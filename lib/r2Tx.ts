import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getR2Client, normalizeStock, R2_BUCKET_NAME, STOCK_KEY, type StockData } from "./r2Json";

// Safe read-modify-write for the JSON documents in R2 (money, stock, logins).
//
// Problem it solves: every save reads a whole JSON file, changes it and writes it back.
// Two saves at the same moment → the later write silently erases the earlier one.
// A 伝票 also touches several files (stock + 売上 + 仕入); a crash halfway leaves them disagreeing.
//
// How:
//  1. Lock. One lock object per group ("money", "auth", "bunsho"), taken with a conditional
//     PUT (If-None-Match: *), so only one save per group runs at a time across all servers.
//     A lock left by a crashed server expires after LOCK_TTL and is taken over (If-Match).
//  2. Run the change against fresh reads; writes are only staged in memory.
//  3. Commit = ONE conditional PUT (If-Match) that rewrites the lock with every new file body
//     inside it. That single PUT is the all-or-nothing point, and it also proves we still own
//     the lock. Then the files are written, then the lock is deleted.
//  4. If a server dies after the commit PUT, its lock (with the bodies) stays behind; whoever
//     takes the expired lock over first finishes writing those files (redo).

export class TxError extends Error {}

/** For catch blocks: the message to show the user if this was a lock/commit problem, else null. */
export const txMessage = (e: unknown) => (e instanceof TxError ? e.message : null);

const LOCK_TTL = 20_000;
const WAIT_MAX = 25_000;
const lockKey = (name: string) => `_tx/${name}.lock`;

type Meta = { $metadata?: { httpStatusCode?: number }; name?: string; Code?: string };
const status = (e: unknown) => (e as Meta)?.$metadata?.httpStatusCode;
const ename = (e: unknown) => (e as Meta)?.name ?? (e as Meta)?.Code;
const isConflict = (e: unknown) => status(e) === 412 || ename(e) === "PreconditionFailed";
const isMissing = (e: unknown) => status(e) === 404 || ename(e) === "NoSuchKey" || ename(e) === "NotFound";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getRaw(key: string): Promise<{ body: string; etag: string } | null> {
  try {
    const res = await getR2Client().send(new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
    return { body: await res.Body!.transformToString("utf-8"), etag: res.ETag || "" };
  } catch (e) {
    if (isMissing(e)) return null;
    throw e;
  }
}

async function putRaw(key: string, body: string, cond: { ifMatch?: string; ifNoneMatch?: string } = {}) {
  const res = await getR2Client().send(new PutObjectCommand({
    Bucket: R2_BUCKET_NAME, Key: key, Body: body, ContentType: "application/json",
    IfMatch: cond.ifMatch, IfNoneMatch: cond.ifNoneMatch,
  }));
  return res.ETag || "";
}

type Journal = { txid: string; writes: { key: string; body: string }[] };
type LockDoc = { owner: string; exp: number; journal?: Journal };
type Held = { name: string; owner: string; etag: string; leftover?: Journal };

async function acquire(name: string): Promise<Held> {
  const owner = randomUUID();
  const deadline = Date.now() + WAIT_MAX;
  const key = lockKey(name);
  for (;;) {
    const body = JSON.stringify({ owner, exp: Date.now() + LOCK_TTL } satisfies LockDoc);
    try {
      return { name, owner, etag: await putRaw(key, body, { ifNoneMatch: "*" }) };
    } catch (e) {
      if (!isConflict(e)) throw e;
    }
    const cur = await getRaw(key);
    if (!cur) continue; // released just now → try again at once
    let old: LockDoc | null = null;
    try { old = JSON.parse(cur.body) as LockDoc; } catch { /* broken lock = expired */ }
    if (!old || !(old.exp > Date.now())) {
      // left behind by a crashed server → take it over (unless someone else just did)
      try {
        return { name, owner, etag: await putRaw(key, body, { ifMatch: cur.etag }), leftover: old?.journal };
      } catch (e) {
        if (!isConflict(e)) throw e;
      }
      continue;
    }
    if (Date.now() > deadline) throw new TxError("ただいま他の保存処理が混み合っています。少し待ってからもう一度お試しください。");
    await sleep(50 + Math.random() * 200);
  }
}

async function applyJournal(j: Journal) {
  await Promise.all(j.writes.map(async (w) => {
    for (let tries = 1; ; tries++) {
      try { return await putRaw(w.key, w.body); } catch (e) { if (tries >= 3) throw e; await sleep(200 * tries); }
    }
  }));
}

/** Delete our lock (If-Match: only if it is still ours). If this fails the lock just expires. */
async function release(h: Held) {
  await getR2Client().send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: lockKey(h.name), IfMatch: h.etag })).catch(() => {});
}

export class Tx {
  private cache = new Map<string, unknown>();
  private dirty = new Set<string>();

  /** Read a JSON document (fresh from R2 the first time; the same object afterwards). */
  async read<T>(key: string, fallback: T): Promise<T> {
    if (this.cache.has(key)) return this.cache.get(key) as T;
    const raw = await getRaw(key);
    const v = raw ? (JSON.parse(raw.body) as T) : fallback;
    this.cache.set(key, v);
    return v;
  }

  async stock(): Promise<StockData> {
    if (this.cache.has(STOCK_KEY)) return this.cache.get(STOCK_KEY) as StockData;
    const raw = await getRaw(STOCK_KEY);
    const v = raw ? normalizeStock(JSON.parse(raw.body) as StockData) : { version: 2, updatedAt: new Date().toISOString(), items: [] };
    this.cache.set(STOCK_KEY, v);
    return v;
  }

  /** Stage a write. Nothing reaches R2 until the whole transaction succeeds. */
  write(key: string, data: unknown) {
    this.cache.set(key, data);
    this.dirty.add(key);
  }

  /** @internal */
  staged() {
    return [...this.dirty].map((key) => ({ key, body: JSON.stringify(this.cache.get(key)) }));
  }
}

const active = new AsyncLocalStorage<Map<string, Tx>>();

/** Test hook: called after the commit PUT, before the files are written. */
export const _testHooks: { afterCommit?: () => Promise<void> | void } = {};

/**
 * Run `fn` as one all-or-nothing save in lock group `name`.
 * A nested call with the same name joins the outer transaction (one lock, one commit).
 * If `fn` throws, nothing is written.
 */
export async function transact<T>(name: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const outer = active.getStore();
  const joined = outer?.get(name);
  if (joined) return fn(joined);

  const held = await acquire(name);
  let keepLock = false;
  try {
    if (held.leftover) await applyJournal(held.leftover); // finish what a crashed server committed
    const tx = new Tx();
    const scope = new Map(outer || []);
    scope.set(name, tx);
    const result = await active.run(scope, () => fn(tx));
    const writes = tx.staged();
    if (!writes.length) return result;

    const j: Journal = { txid: randomUUID(), writes };
    const body = JSON.stringify({ owner: held.owner, exp: Date.now() + LOCK_TTL, journal: j } satisfies LockDoc);
    try {
      held.etag = await putRaw(lockKey(name), body, { ifMatch: held.etag });
    } catch (e) {
      // the PUT may have landed even though the reply was lost: check before saying "not saved"
      const got = await getRaw(lockKey(name)).catch(() => null);
      if (!got || !got.body.includes(j.txid)) {
        if (isConflict(e)) throw new TxError("保存処理がタイムアウトしました。内容は保存されていません。もう一度お試しください。");
        throw e;
      }
      held.etag = got.etag;
    }
    // ↑ committed. From here the change will be completed even if this server dies.
    try {
      await _testHooks.afterCommit?.();
      await applyJournal(j);
    } catch {
      keepLock = true; // the next save in this group takes the expired lock over and finishes the writes
      throw new TxError("保存は受け付けましたが、反映が遅れています。再送信せずに、少し待ってから画面を再読み込みしてください。");
    }
    return result;
  } finally {
    if (!keepLock) await release(held);
  }
}

/** Shorthand: read-modify-write a single JSON document safely. */
export function updateJson<D, T>(group: string, key: string, fallback: D, fn: (doc: D, tx: Tx) => T | Promise<T>): Promise<T> {
  return transact(group, async (tx) => {
    const doc = await tx.read(key, fallback);
    const out = await fn(doc, tx);
    tx.write(key, doc);
    return out;
  });
}
