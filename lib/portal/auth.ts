import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { readR2Json } from "@/lib/r2Json";
import { transact, type Tx } from "@/lib/r2Tx";
import { accounts, ADMIN_IDS } from "./accounts";

// Portal login data in R2 portal/auth.json.
//   demoMode: while on, an account with no personal password can sign in with the shared demo password.
//   users:    personal passwords (scrypt). pv bumps on every change so older cookies stop working.
//   fails:    wrong-password counter per login ID → 15 min lock after 5 misses.
const K = "portal/auth.json";
const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const DEMO_PASSWORD = process.env.PORTAL_DEMO_PASSWORD || "satoh2026";
export const PW_MIN = 8;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

export type UserPw = { salt: string; hash: string; pv: number; temp?: boolean; at: string };
export type AuthDoc = {
  demoMode: boolean;
  users: Record<string, UserPw>;
  fails: Record<string, { n: number; first: number; until?: number }>;
};

let cache: { doc: AuthDoc; t: number } | null = null;
const TTL = 20_000;

const norm = (d: Partial<AuthDoc> | null): AuthDoc => ({ demoMode: d?.demoMode ?? true, users: d?.users ?? {}, fails: d?.fails ?? {} });

export async function readAuth(fresh = false): Promise<AuthDoc> {
  if (!fresh && cache && Date.now() - cache.t < TTL) return cache.doc;
  const doc = norm(await readR2Json<Partial<AuthDoc> | null>(K, null));
  cache = { doc, t: Date.now() };
  return doc;
}

// Every change is one locked read-modify-write (lib/r2Tx.ts): two logins / admin actions
// at the same moment can't erase each other (e.g. a new password lost to a fail counter).
function withAuth<T>(fn: (doc: AuthDoc, save: () => void, tx: Tx) => Promise<T>): Promise<T> {
  return transact("auth", async (tx) => {
    const doc = norm(await tx.read<Partial<AuthDoc> | null>(K, null));
    let dirty = false;
    const out = await fn(doc, () => { dirty = true; }, tx);
    if (dirty) { tx.write(K, doc); cache = null; }
    return out;
  });
}

async function hashPw(pw: string, salt: Buffer) {
  return (await scrypt(pw, salt, 64)).toString("base64");
}

async function matches(u: UserPw, pw: string) {
  const a = Buffer.from(await hashPw(pw, Buffer.from(u.salt, "base64")), "base64");
  const b = Buffer.from(u.hash, "base64");
  return a.length === b.length && timingSafeEqual(a, b);
}

async function makePw(pw: string, pv: number, temp: boolean): Promise<UserPw> {
  const salt = randomBytes(16);
  return { salt: salt.toString("base64"), hash: await hashPw(pw, salt), pv, temp: temp || undefined, at: new Date().toISOString() };
}

export const isAdmin = (memberId: string) => ADMIN_IDS.includes(memberId);
export const loginIdOf = (memberId: string) => Object.keys(accounts).find((k) => accounts[k] === memberId) || "";

export type LoginResult =
  | { ok: true; memberId: string; demo: boolean; pv: number; temp: boolean }
  | { ok: false; error: string };

const BAD = "ログインIDまたはパスワードが正しくありません";

export async function checkLogin(loginId: string, pw: string): Promise<LoginResult> {
  return withAuth(async (doc, save) => {
  const now = Date.now();
  const f = doc.fails[loginId];
  if (f?.until && f.until > now) {
    const min = Math.ceil((f.until - now) / 60000);
    return { ok: false, error: `パスワードを${MAX_FAILS}回間違えたため、ロック中です。${min}分後に再度お試しください。` };
  }
  const memberId = accounts[loginId];
  const u = memberId ? doc.users[memberId] : undefined;
  let res: LoginResult | null = null;
  if (memberId && u && (await matches(u, pw))) res = { ok: true, memberId, demo: false, pv: u.pv, temp: !!u.temp };
  else if (memberId && !u && doc.demoMode && pw === DEMO_PASSWORD) res = { ok: true, memberId, demo: true, pv: 0, temp: false };

  if (res) {
    if (f) { delete doc.fails[loginId]; save(); }
    return res;
  }
  // count misses only for real IDs so random IDs can't bloat the file
  if (memberId) {
    const cur = f && now - f.first < LOCK_MS ? f : { n: 0, first: now };
    cur.n += 1;
    if (cur.n >= MAX_FAILS) cur.until = now + LOCK_MS;
    doc.fails[loginId] = cur;
    save();
    if (cur.until) return { ok: false, error: `パスワードを${MAX_FAILS}回間違えたため、15分間ロックしました。` };
  }
  if (memberId && !u && !doc.demoMode) {
    return { ok: false, error: "このIDはまだパスワードが発行されていません。管理者に仮パスワードの発行を依頼してください。" };
  }
  return { ok: false, error: BAD };
  });
}

/** Is a session cookie (already signature-checked) still valid against the current auth data? */
export async function sessionStillValid(s: { memberId: string; demo?: boolean; pv?: number }) {
  const doc = await readAuth();
  const u = doc.users[s.memberId];
  if (u) return !s.demo && s.pv === u.pv;
  return !!s.demo && doc.demoMode;
}

export function checkNewPw(pw: string, confirm: string) {
  if (pw.length < PW_MIN) return `パスワードは${PW_MIN}文字以上にしてください`;
  if (pw.length > 128) return "パスワードが長すぎます";
  if (pw !== confirm) return "確認用パスワードが一致しません";
  if (pw === DEMO_PASSWORD) return "デモ用パスワードは使えません";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "英字と数字を両方含めてください";
  return null;
}

/** Change my own password. `current` is required when I already have a personal (non-temp) one. */
export async function changePassword(memberId: string, current: string, next: string) {
  return withAuth(async (doc, save) => {
  const u = doc.users[memberId];
  if (u && !u.temp && !(await matches(u, current))) return { error: "現在のパスワードが正しくありません" };
  if (u && (await matches(u, next))) return { error: "現在と同じパスワードは使えません" };
  const pv = (u?.pv || 0) + 1;
  doc.users[memberId] = await makePw(next, pv, false);
  delete doc.fails[loginIdOf(memberId)];
  save();
  return { pv };
  });
}

const TEMP_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

/** Admin: issue a one-time temporary password (must be changed at next login). */
export async function issueTemp(memberId: string) {
  return withAuth(async (doc, save) => {
  const bytes = randomBytes(10);
  let pw = Array.from(bytes, (b) => TEMP_CHARS[b % TEMP_CHARS.length]).join("");
  if (!/\d/.test(pw)) pw = pw.slice(0, 9) + "7";
  doc.users[memberId] = await makePw(pw, (doc.users[memberId]?.pv || 0) + 1, true);
  delete doc.fails[loginIdOf(memberId)];
  save();
  return pw;
  });
}

/** Lock / recent-miss state of a login ID for the admin screen. */
export function failState(doc: AuthDoc, loginId: string, now = Date.now()) {
  const f = doc.fails[loginId];
  return { locked: !!(f?.until && f.until > now), fails: f && now - f.first < LOCK_MS ? f.n : 0 };
}

export async function unlock(memberId: string) {
  await withAuth(async (doc, save) => {
    delete doc.fails[loginIdOf(memberId)];
    save();
  });
}

export async function setDemoMode(on: boolean, byMemberId: string) {
  return withAuth(async (doc, save) => {
  if (!on) {
    const me = doc.users[byMemberId];
    if (!me || me.temp) return "デモモードを切る前に、ご自身の個人パスワードを設定してください（締め出し防止）";
  }
  doc.demoMode = on;
  save();
  return null;
  });
}
