import "server-only";
import { readR2Json, STOCK_KEY } from "@/lib/r2Json";
import { transact } from "@/lib/r2Tx";
import { getModelCodesForSlug, getProductBySlug } from "@/lib/inventory";
import { MasterError, setMitsumoriStatus } from "@/lib/master/store";
import { rid } from "@/lib/master/types";
import { isManual, isOrder, receivedOf, type HanbaiRecord, type ShiireInput, type ShiireRecord, type SlipLineInput, type UriageInput } from "./types";

// 売上入力 / 仕入入力 (like 機工マスター): one slip per sale or purchase, with free
// (non-catalogue) lines allowed. Only lines marked fromStock move the homepage stock.
// Records go into the same documents as the homepage carts, so 売上・仕入 show one list each.
const K_SO = "portal/hanbai.json";
const K_PO = "portal/shiire.json";
type SoDoc = { version: 1; records: HanbaiRecord[] };
type PoDoc = { version: 1; records: ShiireRecord[] };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const s = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const opt = (v: unknown, max = 200) => s(v, max) || undefined;
const money = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e10 ? Math.round(v * 100) / 100 : undefined);
const now = () => new Date().toISOString();

function nextId(prefix: string, date: string, ids: string[]) {
  const day = date.replaceAll("-", "");
  const used = ids.filter((i) => i.startsWith(`${prefix}-${day}-`)).map((i) => Number(i.slice(-3)));
  return `${prefix}-${day}-${String((used.length ? Math.max(...used) : 0) + 1).padStart(3, "0")}`;
}

function cleanLines(raw: unknown, what: string) {
  if (!Array.isArray(raw) || raw.length === 0) throw new MasterError("明細がありません");
  if (raw.length > 300) throw new MasterError("明細は300行までです");
  return (raw as SlipLineInput[]).map((l) => {
    const model = s(l?.model, 80), name = s(l?.name, 120);
    const label = model || name || "（品名なし）";
    if (!model && !name) throw new MasterError("品番か品名を入力してください");
    const qty = typeof l?.qty === "number" && l.qty > 0 && l.qty <= 100000 ? Math.round(l.qty * 100) / 100 : 0;
    if (!qty) throw new MasterError(`数量が不正です: ${label}`);
    const price = money(l?.price);
    if (price === undefined) throw new MasterError(`${what}が不正です: ${label}`);
    let slug = opt(l?.slug, 120);
    let maker = s(l?.maker, 60), pname = name;
    const fromStock = !!l?.fromStock && !!slug;
    if (slug && isManual(slug)) {
      // 手入力商品 (registered from the cart / 仕入入力, not in the catalogue)
      if (!model) throw new MasterError(`手入力商品の品番を入力してください: ${label}`);
    } else if (slug) {
      const p = getProductBySlug(slug);
      const models = p ? p.models ?? getModelCodesForSlug(slug) : [];
      if (!p || (models.length ? !models.includes(model) : model !== "")) {
        if (fromStock) throw new MasterError(`在庫品が見つかりません: ${label}`);
        slug = undefined; // not a catalogue item after all: keep it as a free line
      } else {
        pname = pname || p.name; maker = maker || p.maker;
      }
    }
    if (fromStock && !Number.isInteger(qty)) throw new MasterError(`在庫品の数量は整数で入力してください: ${label}`);
    return {
      id: s(l?.id, 20) || rid(), slug: slug || "", model, name: pname, maker, spec: opt(l?.spec, 160), unit: opt(l?.unit, 10) || "個",
      qty, price, cost: money(l?.cost), supplierCode: opt(l?.supplierCode, 8), supplierName: opt(l?.supplierName, 80),
      fromStock: fromStock && !!slug, note: opt(l?.note, 200),
    };
  });
}

/** 売上入力: save one sales slip; optionally (売上仕入同時) the matching purchase slips. */
export async function saveUriage(b: UriageInput, op: { id: string; name: string }) {
  const customer = s(b?.customer, 80);
  if (!customer) throw new MasterError("得意先を入力してください");
  if (!DATE.test(b?.shipDate || "")) throw new MasterError("売上日が不正です");
  const lines = cleanLines(b.lines, "売単価");

  // one all-or-nothing save: stock + 売上 + 同時仕入 + 見積 status (lib/r2Tx.ts)
  return transact("money", async (tx) => {
  const stockLines = lines.filter((l) => l.fromStock);
  const stock = stockLines.length ? await tx.stock() : null;
  const short: string[] = [];
  const outLines = lines.map((l) => {
    const { price, ...rest } = l;
    const line = { ...rest, unitPrice: price } as HanbaiRecord["lines"][number];
    if (l.fromStock && stock) {
      const item = stock.items.find((i) => i.slug === l.slug && i.model === l.model);
      const before = item?.stock ?? 0;
      if (isManual(l.slug) && item) { line.name = line.name || item.name || l.model; line.maker = line.maker || item.maker || ""; }
      if (l.qty > before) short.push(`${l.model || l.name}（在庫 ${before} / 売上 ${l.qty}）`);
      else item!.stock = before - l.qty;
      line.before = before; line.after = before - l.qty;
    }
    return line;
  });
  if (short.length) throw new MasterError(`在庫が足りません：${short.join("、")}（直送・取寄なら「在庫」のチェックを外してください）`);

  const so = await tx.read<SoDoc>(K_SO, { version: 1, records: [] });
  const po = await tx.read<PoDoc>(K_PO, { version: 1, records: [] });
  const id = nextId("SO", b.shipDate, so.records.map((r) => r.id));

  // 売上仕入同時: one 仕入伝票 per supplier for direct/ordered lines that have a 原価
  const pos: ShiireRecord[] = [];
  if (b.doShiire) {
    const groups = new Map<string, typeof lines>();
    for (const l of lines) {
      const key = l.supplierCode || l.supplierName;
      if (!l.fromStock && key && l.cost !== undefined) groups.set(key, [...(groups.get(key) || []), l]);
    }
    for (const ls of groups.values()) {
      const pid = nextId("PO", b.shipDate, [...po.records.map((r) => r.id), ...pos.map((p) => p.id)]);
      pos.push({
        id: pid, createdAt: now(), deliveredOn: b.shipDate, operatorId: op.id, operatorName: op.name,
        supplier: ls[0].supplierName || ls[0].supplierCode!, supplierCode: ls[0].supplierCode, linkedSo: id,
        note: `売上仕入同時（${id} ${customer}）`, status: "有効",
        lines: ls.map((l) => ({ id: l.id, slug: l.slug, model: l.model, name: l.name, maker: l.maker, spec: l.spec, unit: l.unit, qty: l.qty, unitCost: l.cost!, fromStock: false })),
        total: Math.round(ls.reduce((t, l) => t + l.qty * l.cost!, 0)),
      });
    }
  }

  const record: HanbaiRecord = {
    id, createdAt: now(), shipDate: b.shipDate, operatorId: op.id, operatorName: op.name,
    customer, customerCode: opt(b.customerCode, 8), customerContact: opt(b.customerContact, 40), deliveryTo: opt(b.deliveryTo, 80),
    orderNo: opt(b.orderNo, 40), mitsumoriId: opt(b.mitsumoriId, 20), note: opt(b.note, 500), status: "有効",
    lines: outLines, total: Math.round(outLines.reduce((t, l) => t + l.qty * l.unitPrice, 0)),
    linkedPo: pos.length ? pos.map((p) => p.id) : undefined,
  };

  if (stock) { stock.updatedAt = now(); tx.write(STOCK_KEY, stock); }
  so.records.unshift(record);
  tx.write(K_SO, so);
  if (pos.length) { po.records.unshift(...pos); tx.write(K_PO, po); }
  // joins this transaction; a missing/unknown 見積 must not block the sale
  if (record.mitsumoriId) await setMitsumoriStatus(record.mitsumoriId, "受注", record.id).catch(() => {});
  return { record, purchases: pos };
  });
}

/** 仕入入力: save one purchase slip. Lines marked fromStock are added to the stock (入庫). */
export async function saveShiireSlip(b: ShiireInput, op: { id: string; name: string }) {
  const supplier = s(b?.supplier, 80);
  if (!supplier) throw new MasterError("仕入先を入力してください");
  if (!DATE.test(b?.deliveredOn || "")) throw new MasterError("仕入日が不正です");
  const lines = cleanLines(b.lines, "仕入単価");

  return transact("money", async (tx) => {
  const stock = lines.some((l) => l.fromStock) ? await tx.stock() : null;
  const outLines = lines.map((l) => {
    const { price, cost: _c, supplierCode: _sc, supplierName: _sn, ...rest } = l;
    void _c; void _sc; void _sn;
    const line = { ...rest, unitCost: price } as ShiireRecord["lines"][number];
    if (l.fromStock && stock) {
      let item = stock.items.find((i) => i.slug === l.slug && i.model === l.model);
      if (!item) { item = { slug: l.slug, model: l.model, stock: 0 }; stock.items.push(item); }
      if (isManual(l.slug)) { item.name = item.name || l.name || l.model; item.maker = item.maker || l.maker; }
      line.before = item.stock; item.stock += l.qty; line.after = item.stock;
    }
    return line;
  });

  const po = await tx.read<PoDoc>(K_PO, { version: 1, records: [] });
  const record: ShiireRecord = {
    id: nextId("PO", b.deliveredOn, po.records.map((r) => r.id)), createdAt: now(), deliveredOn: b.deliveredOn,
    operatorId: op.id, operatorName: op.name, supplier, supplierCode: opt(b.supplierCode, 8), slipNo: opt(b.slipNo, 40),
    note: opt(b.note, 500), status: "有効", lines: outLines, total: Math.round(outLines.reduce((t, l) => t + l.qty * l.unitCost, 0)),
  };
  if (stock) { stock.updatedAt = now(); tx.write(STOCK_KEY, stock); }
  po.records.unshift(record);
  tx.write(K_PO, po);
  return { record };
  });
}

/** 伝票取消: mark a slip cancelled and undo its stock movement (a 売上 also cancels its 同時仕入). */
export async function cancelSlip(id: string, op: { name: string }) {
  const isSo = id.startsWith("SO-");
  if (!isSo && !id.startsWith("PO-")) throw new MasterError("伝票番号が不正です");
  return transact("money", async (tx) => {
  const so = await tx.read<SoDoc>(K_SO, { version: 1, records: [] });
  const po = await tx.read<PoDoc>(K_PO, { version: 1, records: [] });
  const rec = isSo ? so.records.find((r) => r.id === id) : po.records.find((r) => r.id === id);
  if (!rec) throw new MasterError("伝票が見つかりません");
  if (rec.status === "取消") throw new MasterError("この伝票はすでに取消済みです");

  // 在庫注文: only the quantities that actually arrived went into the stock
  const order = !isSo && isOrder(rec as ShiireRecord) ? (rec as ShiireRecord) : null;
  const got = order ? receivedOf(order) : [];
  const moved = order
    ? order.lines.map((l, i) => ({ ...l, qty: got[i] || 0 })).filter((l, i) => l.qty > 0 && l.fromStock !== false && l.slug && order.lines[i])
    : rec.lines.filter((l) => l.before !== undefined && l.after !== undefined);
  const stock = moved.length ? await tx.stock() : null;
  if (stock) {
    const short: string[] = [];
    for (const l of moved) {
      let item = stock.items.find((i) => i.slug === l.slug && i.model === l.model);
      if (!item) { item = { slug: l.slug, model: l.model, stock: 0, ...(isManual(l.slug) ? { name: l.name, maker: l.maker } : {}) }; stock.items.push(item); }
      if (isSo) item.stock += l.qty;
      else if (item.stock < l.qty) short.push(`${l.model || l.name}（在庫 ${item.stock}）`);
      else item.stock -= l.qty;
    }
    if (short.length) throw new MasterError(`入庫分がすでに出荷済みのため取消できません：${short.join("、")}`);
    stock.updatedAt = now();
  }
  const mark = (r: { status?: string; cancelledAt?: string; cancelledBy?: string }) => { r.status = "取消"; r.cancelledAt = now(); r.cancelledBy = op.name; };
  mark(rec);
  const linked = isSo ? ((rec as HanbaiRecord).linkedPo || []) : [];
  for (const pid of linked) { const p = po.records.find((r) => r.id === pid); if (p && p.status !== "取消") mark(p); }

  if (stock) tx.write(STOCK_KEY, stock);
  if (isSo) tx.write(K_SO, so);
  if (!isSo || linked.length) tx.write(K_PO, po);
  return { ok: true, cancelled: [id, ...linked] };
  });
}

export async function getSlip(id: string) {
  if (id.startsWith("SO-")) return (await readR2Json<SoDoc>(K_SO, { version: 1, records: [] })).records.find((r) => r.id === id) || null;
  if (id.startsWith("PO-")) return (await readR2Json<PoDoc>(K_PO, { version: 1, records: [] })).records.find((r) => r.id === id) || null;
  return null;
}
