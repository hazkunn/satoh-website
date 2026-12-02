import "server-only";
import { readR2Json } from "@/lib/r2Json";
import { transact, updateJson, type Tx } from "@/lib/r2Tx";
import { MITSUMORI_STATUSES, UNITS, rid, type Contact, type Mitsumori, type Tanka, type Torihiki, type TorihikiKind } from "./types";

// Master data for the portal, stored as JSON documents in R2 next to the stock file.
const K_TORI = "portal/torihikisaki.json";
const K_TANKA = "portal/tanka.json";
const K_MITSU = "portal/mitsumori.json";

export class MasterError extends Error {}

const s = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const opt = (v: unknown, max = 200) => s(v, max) || undefined;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e10 ? Math.round(v * 100) / 100 : undefined);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const now = () => new Date().toISOString();
const todayJst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

// ── 取引先 ─────────────────────────────────────────────

// Demo companies (fictional; email domains use the reserved .example TLD).
function seed(): Torihiki[] {
  const t = now();
  const c = (name: string, dept: string, title: string, email: string, tel: string, main = false): Contact =>
    ({ id: rid(), name, dept, title, email, tel, main });
  const row = (code: string, kind: TorihikiKind, name: string, kana: string, address: string, tel: string, fax: string,
    domain: string, closing: string, ourStaff: string, contacts: Contact[]): Torihiki =>
    ({ code, kind, name, kana, address, tel, fax, email: `info@${domain}`, closing, ourStaff, contacts, updatedAt: t });
  return [
    row("00100001", "得意先", "三島パルプ工業㈱", "ミシマパルプコウギョウ", "愛媛県四国中央市三島○○町1-2", "0896-00-1001", "0896-00-1002", "mishima-pulp.example", "月末締 翌月末払", "小林 翔",
      [c("井上 健一", "工務課", "課長", "k.inoue@mishima-pulp.example", "0896-00-1011", true), c("村上 彩", "資材課", "", "a.murakami@mishima-pulp.example", "0896-00-1012")]),
    row("00100002", "得意先", "伊予製作所㈱", "イヨセイサクショ", "愛媛県西条市○○1-5", "0897-00-2001", "0897-00-2002", "iyo-ss.example", "20日締 翌月20日払", "小林 翔",
      [c("高橋 誠", "生産技術部", "係長", "m.takahashi@iyo-ss.example", "0897-00-2011", true)]),
    row("00100003", "得意先", "新居浜化学㈱", "ニイハマカガク", "愛媛県新居浜市○○町3-8", "0897-00-3001", "0897-00-3002", "niihama-chem.example", "月末締 翌々月10日払", "",
      [c("渡辺 由美", "購買部", "", "y.watanabe@niihama-chem.example", "0897-00-3011", true), c("森 大輔", "設備保全課", "主任", "d.mori@niihama-chem.example", "0897-00-3012")]),
    row("00100004", "得意先", "東予製紙㈱", "トウヨセイシ", "愛媛県四国中央市○○町2-14", "0896-00-4001", "0896-00-4002", "toyo-paper.example", "月末締 翌月末払", "",
      [c("山本 拓也", "工場 保全係", "", "t.yamamoto@toyo-paper.example", "0896-00-4011", true)]),
    row("00100005", "得意先", "川之江紙工㈱", "カワノエシコウ", "愛媛県四国中央市川之江町○○", "0896-00-5001", "0896-00-5002", "kawanoe-shiko.example", "15日締 翌月15日払", "",
      [c("中村 亜美", "総務部", "", "a.nakamura@kawanoe-shiko.example", "0896-00-5011", true)]),
    row("00100006", "得意先", "宇摩運輸㈱", "ウマウンユ", "愛媛県四国中央市○○町7-1", "0896-00-6001", "0896-00-6002", "uma-unyu.example", "月末締 翌月末払", "",
      [c("佐々木 隆", "車両管理課", "", "t.sasaki@uma-unyu.example", "0896-00-6011", true)]),
    row("00000101", "仕入先", "西日本機工商事㈱", "ニシニホンキコウショウジ", "広島県広島市○○区1-1", "082-000-1101", "082-000-1102", "nishinihon-kiko.example", "月末締 翌月末払", "",
      [c("岡田 浩二", "四国営業所", "所長", "k.okada@nishinihon-kiko.example", "089-000-1111", true), c("松本 舞", "業務課", "", "m.matsumoto@nishinihon-kiko.example", "089-000-1112")]),
    row("00000102", "仕入先", "四国ベアリング㈱", "シコクベアリング", "香川県高松市○○町4-2", "087-000-1201", "087-000-1202", "shikoku-brg.example", "月末締 翌月末払", "",
      [c("藤田 昇", "営業部", "", "n.fujita@shikoku-brg.example", "087-000-1211", true)]),
    row("00000103", "仕入先", "瀬戸内資材㈱", "セトウチシザイ", "愛媛県今治市○○1-9", "0898-00-1301", "0898-00-1302", "setouchi-shizai.example", "20日締 翌月末払", "",
      [c("石川 智子", "営業課", "", "t.ishikawa@setouchi-shizai.example", "0898-00-1311", true)]),
    row("00000104", "仕入先", "大阪ポンプ販売㈱", "オオサカポンプハンバイ", "大阪府大阪市○○区2-3", "06-0000-1401", "06-0000-1402", "osaka-pump.example", "月末締 翌月末払", "",
      [c("前田 剛", "西日本営業部", "課長", "g.maeda@osaka-pump.example", "06-0000-1411", true)]),
    row("00000105", "仕入先", "三ツ星ベルト販売㈱", "ミツボシベルトハンバイ", "兵庫県神戸市○○区5-5", "078-000-1501", "078-000-1502", "mbl-hanbai.example", "月末締 翌月末払", "",
      [c("小川 亮", "中四国営業課", "", "r.ogawa@mbl-hanbai.example", "078-000-1511", true)]),
    row("00000106", "得意先・仕入先", "愛媛機材センター㈱", "エヒメキザイセンター", "愛媛県松山市○○町6-6", "089-000-1601", "089-000-1602", "ehime-kizai.example", "月末締 翌月末払", "",
      [c("西村 修", "営業部", "", "o.nishimura@ehime-kizai.example", "089-000-1611", true)]),
  ];
}

type ToriDoc = { version: 1; items: Torihiki[] };

// all master saves go through lib/r2Tx.ts (lock group "money"), so parallel saves can't erase each other
async function toriItems(tx: Tx): Promise<Torihiki[]> {
  const doc = await tx.read<ToriDoc | null>(K_TORI, null);
  if (doc) return doc.items;
  const items = seed();
  tx.write(K_TORI, { version: 1, items });
  return items;
}

export async function listTorihiki(): Promise<Torihiki[]> {
  const doc = await readR2Json<ToriDoc | null>(K_TORI, null);
  if (doc) return doc.items;
  return transact("money", toriItems);
}

const KINDS: TorihikiKind[] = ["得意先", "仕入先", "得意先・仕入先"];

function cleanTorihiki(b: Partial<Torihiki>): Omit<Torihiki, "code" | "updatedAt"> {
  const name = s(b.name, 80);
  if (!name) throw new MasterError("会社名を入力してください");
  if (!KINDS.includes(b.kind as TorihikiKind)) throw new MasterError("区分が不正です");
  const contacts = (Array.isArray(b.contacts) ? b.contacts : []).slice(0, 50).map((c) => {
    const email = opt(c?.email, 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new MasterError(`メールアドレスが不正です: ${email}`);
    return { id: s(c?.id, 20) || rid(), name: s(c?.name, 40), dept: opt(c?.dept, 60), title: opt(c?.title, 30), email,
      tel: opt(c?.tel, 30), mobile: opt(c?.mobile, 30), main: !!c?.main };
  }).filter((c) => c.name);
  return { kind: b.kind as TorihikiKind, name, kana: opt(b.kana, 80), zip: opt(b.zip, 10), address: opt(b.address, 160), tel: opt(b.tel, 30),
    fax: opt(b.fax, 30), email: opt(b.email, 120), closing: opt(b.closing, 60), ourStaff: opt(b.ourStaff, 40), note: opt(b.note, 1000), contacts };
}

/** Create (no code) or update (existing code) a company. */
export async function saveTorihiki(b: Partial<Torihiki>): Promise<Torihiki> {
  const data = cleanTorihiki(b);
  return transact("money", async (tx) => {
  const items = await toriItems(tx);
  let code = s(b.code, 8);
  const i = code ? items.findIndex((t) => t.code === code) : -1;
  if (code && i < 0) throw new MasterError("取引先が見つかりません");
  if (!code) {
    // customers 001xxxxx, suppliers 000xxxxx — next free number in the range
    const base = data.kind === "得意先" ? 100000 : 0;
    const used = items.map((t) => Number(t.code)).filter((n) => n > base && n < base + 100000);
    code = String((used.length ? Math.max(...used) : base + 100) + 1).padStart(8, "0");
  }
  const rec: Torihiki = { ...data, code, updatedAt: now() };
  if (i >= 0) items[i] = rec; else items.push(rec);
  tx.write(K_TORI, { version: 1, items });
  return rec;
  });
}

export async function deleteTorihiki(code: string) {
  await transact("money", async (tx) => {
    const items = await toriItems(tx);
    const next = items.filter((t) => t.code !== code);
    if (next.length === items.length) throw new MasterError("取引先が見つかりません");
    tx.write(K_TORI, { version: 1, items: next });
  });
}

// ── 得意先別単価 ──────────────────────────────────────

type TankaDoc = { version: 1; items: Tanka[] };

export async function listTanka(customerCode?: string): Promise<Tanka[]> {
  const doc = await readR2Json<TankaDoc>(K_TANKA, { version: 1, items: [] });
  return customerCode ? doc.items.filter((t) => t.customerCode === customerCode) : doc.items;
}

/** Upsert by (customer, model): a customer has one current price per item. */
export async function saveTanka(b: Partial<Tanka>, by: string): Promise<Tanka> {
  const customerCode = s(b.customerCode, 8);
  const model = s(b.model, 80);
  const price = num(b.price);
  if (!customerCode) throw new MasterError("得意先がありません");
  if (!model) throw new MasterError("品番を入力してください");
  if (price === undefined) throw new MasterError("単価が不正です");
  const validFrom = DATE.test(b.validFrom || "") ? b.validFrom! : todayJst();
  return updateJson<TankaDoc, Tanka>("money", K_TANKA, { version: 1, items: [] }, (doc) => {
  const i = doc.items.findIndex((t) => (b.id && t.id === b.id) || (t.customerCode === customerCode && t.model === model));
  const rec: Tanka = { id: i >= 0 ? doc.items[i].id : rid(), customerCode, slug: opt(b.slug, 120), model, name: s(b.name, 120), maker: s(b.maker, 60),
    price, unit: opt(b.unit, 10), validFrom, note: opt(b.note, 300), updatedBy: by, updatedAt: now() };
  if (i >= 0) doc.items[i] = rec; else doc.items.push(rec);
  return rec;
  });
}

export async function deleteTanka(id: string) {
  await updateJson<TankaDoc, void>("money", K_TANKA, { version: 1, items: [] }, (doc) => {
    doc.items = doc.items.filter((t) => t.id !== id);
  });
}

// ── 見積 ──────────────────────────────────────────────

type MitsuDoc = { version: 1; items: Mitsumori[] };

export async function listMitsumori(): Promise<Mitsumori[]> {
  return (await readR2Json<MitsuDoc>(K_MITSU, { version: 1, items: [] })).items;
}

export async function getMitsumori(id: string) {
  return (await listMitsumori()).find((m) => m.id === id) || null;
}

function cleanMitsumori(b: Partial<Mitsumori>) {
  const customerName = s(b.customerName, 80);
  if (!customerName) throw new MasterError("得意先を入力してください");
  const date = DATE.test(b.date || "") ? b.date! : todayJst();
  const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 300).map((l) => {
    const qty = num(l?.qty);
    if (!qty) throw new MasterError(`数量が不正です: ${s(l?.model, 40) || s(l?.name, 40)}`);
    return {
      id: s(l?.id, 20) || rid(), slug: opt(l?.slug, 120), model: s(l?.model, 80), name: s(l?.name, 120), maker: s(l?.maker, 60), spec: opt(l?.spec, 160),
      qty, unit: UNITS.includes(l?.unit as string) ? l!.unit : s(l?.unit, 10) || "個",
      supplierCode: opt(l?.supplierCode, 8), supplierName: opt(l?.supplierName, 80), irai: !!l?.irai,
      cost: num(l?.cost), supplierLeadTime: opt(l?.supplierLeadTime, 40), price: num(l?.price), listPrice: num(l?.listPrice),
      leadTime: opt(l?.leadTime, 40), note: opt(l?.note, 200),
    };
  }).filter((l) => l.model || l.name);
  return {
    date, customerName, customerCode: opt(b.customerCode, 8), customerContact: opt(b.customerContact, 40), subject: s(b.subject, 120) || "御見積",
    status: MITSUMORI_STATUSES.includes(b.status!) ? b.status! : "作成中",
    validUntil: opt(b.validUntil, 40), delivery: opt(b.delivery, 60), place: opt(b.place, 60), payment: opt(b.payment, 60),
    replyBy: opt(b.replyBy, 20), note: opt(b.note, 1000), lines,
  };
}

export async function saveMitsumori(b: Partial<Mitsumori>, op: { id: string; name: string }): Promise<Mitsumori> {
  const data = cleanMitsumori(b);
  return updateJson<MitsuDoc, Mitsumori>("money", K_MITSU, { version: 1, items: [] }, (doc) => {
  const i = b.id ? doc.items.findIndex((m) => m.id === b.id) : -1;
  if (b.id && i < 0) throw new MasterError("見積が見つかりません");
  let rec: Mitsumori;
  if (i >= 0) {
    rec = { ...doc.items[i], ...data, updatedAt: now() };
    doc.items[i] = rec;
  } else {
    const day = todayJst().replaceAll("-", "");
    // max+1 (not count+1): a deleted quote must not let its number be reused
    const seq = Math.max(0, ...doc.items.filter((m) => m.id.startsWith(`Q-${day}-`)).map((m) => Number(m.id.slice(-3)) || 0)) + 1;
    rec = { ...data, id: `Q-${day}-${String(seq).padStart(3, "0")}`, operatorId: op.id, operatorName: op.name, createdAt: now(), updatedAt: now() };
    doc.items.unshift(rec);
  }
  return rec;
  });
}

export async function deleteMitsumori(id: string) {
  await updateJson<MitsuDoc, void>("money", K_MITSU, { version: 1, items: [] }, (doc) => {
    doc.items = doc.items.filter((m) => m.id !== id);
  });
}

/** Called inside 売上入力's transaction too: then it joins it (same lock, same commit). */
export async function setMitsumoriStatus(id: string, status: Mitsumori["status"], salesId?: string) {
  await transact("money", async (tx) => {
    const doc = await tx.read<MitsuDoc>(K_MITSU, { version: 1, items: [] });
    const m = doc.items.find((x) => x.id === id);
    if (!m) return;
    m.status = status; m.updatedAt = now();
    if (salesId) m.salesIds = [...new Set([...(m.salesIds || []), salesId])];
    tx.write(K_MITSU, doc);
  });
}
