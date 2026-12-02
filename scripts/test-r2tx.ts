// Real-R2 test for lib/r2Tx.ts. Run: npx tsx scripts/test-r2tx.ts  (uses .env.local, prints no secrets)
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd(), false, { info: () => {}, error: console.error });
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

const P = "_test/tx/";
let fail = 0;
const ok = (c: boolean, msg: string) => { console.log(`${c ? "PASS" : "FAIL"} ${msg}`); if (!c) fail++; };

async function main() {
  const { getR2Client, R2_BUCKET_NAME: B } = await import("../lib/r2Json");
  const { transact, TxError, _testHooks } = await import("../lib/r2Tx");
  const c = getR2Client();
  const get = async (k: string) => { try { const r = await c.send(new GetObjectCommand({ Bucket: B, Key: k })); return JSON.parse(await r.Body!.transformToString()); } catch { return null; } };
  const del = (k: string) => c.send(new DeleteObjectCommand({ Bucket: B, Key: k })).catch(() => {});
  const code = (e: unknown) => (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
  for (const k of ["a.json", "b.json", "raw.json"]) await del(P + k);
  await del("_tx/_test.lock");

  // 1. R2 honors conditional writes
  await c.send(new PutObjectCommand({ Bucket: B, Key: P + "raw.json", Body: "1", IfNoneMatch: "*" }));
  let s = 0; try { await c.send(new PutObjectCommand({ Bucket: B, Key: P + "raw.json", Body: "2", IfNoneMatch: "*" })); } catch (e) { s = code(e) || -1; }
  ok(s === 412, `If-None-Match:* on existing key refused (status ${s})`);
  s = 0; try { await c.send(new PutObjectCommand({ Bucket: B, Key: P + "raw.json", Body: "3", IfMatch: '"0000"' })); } catch (e) { s = code(e) || -1; }
  ok(s === 412, `If-Match with wrong ETag refused (status ${s})`);
  ok((await get(P + "raw.json")) === 1, "refused writes changed nothing");

  // 2. parallel saves: no lost update, two files stay consistent
  const N = 12; const t0 = Date.now();
  await Promise.all(Array.from({ length: N }, () => transact("_test", async (tx) => {
    const a = await tx.read(P + "a.json", { n: 0 }); const b = await tx.read(P + "b.json", { n: 0 });
    a.n += 1; b.n -= 1; tx.write(P + "a.json", a); tx.write(P + "b.json", b);
  })));
  const a1 = await get(P + "a.json"), b1 = await get(P + "b.json");
  ok(a1?.n === N && b1?.n === -N, `${N} parallel saves: a=${a1?.n} b=${b1?.n} (${Date.now() - t0}ms)`);

  // 3. error inside the change → nothing written
  await transact("_test", async (tx) => { const a = await tx.read(P + "a.json", { n: 0 }); a.n = 999; tx.write(P + "a.json", a); throw new Error("boom"); }).catch(() => {});
  ok((await get(P + "a.json"))?.n === N, "failed change wrote nothing");

  // 4. nested same-group call joins the outer transaction
  await transact("_test", async (tx) => {
    const a = await tx.read(P + "a.json", { n: 0 }); a.n += 1; tx.write(P + "a.json", a);
    await transact("_test", async (tx2) => { const b = await tx2.read(P + "b.json", { n: 0 }); b.n -= 1; tx2.write(P + "b.json", b); });
  });
  ok((await get(P + "a.json"))?.n === N + 1 && (await get(P + "b.json"))?.n === -N - 1, "nested call joined (no deadlock)");

  // 5. server dies right after the commit point → next save finishes it
  _testHooks.afterCommit = () => { throw new Error("simulated crash"); };
  let te = false;
  await transact("_test", async (tx) => {
    const a = await tx.read(P + "a.json", { n: 0 }); const b = await tx.read(P + "b.json", { n: 0 });
    a.n += 100; b.n -= 100; tx.write(P + "a.json", a); tx.write(P + "b.json", b);
  }).catch((e) => { te = e instanceof TxError; });
  _testHooks.afterCommit = undefined;
  ok(te, "crash after commit reports 'saved, applying later'");
  ok((await get(P + "a.json"))?.n === N + 1, "files untouched right after the crash");
  const t2 = Date.now();
  await transact("_test", async (tx) => { await tx.read(P + "a.json", { n: 0 }); });
  console.log(`  (recovery waited ${Date.now() - t2}ms for the dead lock to expire)`);
  ok((await get(P + "a.json"))?.n === N + 101 && (await get(P + "b.json"))?.n === -N - 101, "next save replayed the committed change (both files)");
  ok((await get("_tx/_test.lock")) === null, "lock (with its journal) cleaned up");

  // 6. lock left by a dead server is taken over after it expires
  await c.send(new PutObjectCommand({ Bucket: B, Key: "_tx/_test.lock", Body: JSON.stringify({ owner: "dead", exp: Date.now() - 1 }) }));
  const t1 = Date.now();
  await transact("_test", async (tx) => { const a = await tx.read(P + "a.json", { n: 0 }); a.n += 1; tx.write(P + "a.json", a); });
  ok((await get(P + "a.json"))?.n === N + 102, `expired lock taken over (${Date.now() - t1}ms)`);
  ok((await get("_tx/_test.lock")) === null, "lock released");

  for (const k of ["a.json", "b.json", "raw.json"]) await del(P + k);
  console.log(fail ? `${fail} FAILED` : "ALL PASS");
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error("ERROR", e?.name, e?.message); process.exit(1); });
