import "server-only";
import { readR2Json, STOCK_KEY } from "@/lib/r2Json";
import { transact } from "@/lib/r2Tx";
import { getModelCodesForSlug, getProductBySlug } from "@/lib/inventory";
import { isManual, type HanbaiRecord, type HanbaiRequest } from "./types";

// Sales (販売・出荷) records: each one takes the shipped quantities OUT of the
// homepage stock (R2 inventory/stock.json).
const KEY = "portal/hanbai.json";
type Doc = { version: 1; records: HanbaiRecord[] };

export async function listHanbai(): Promise<HanbaiRecord[]> {
  const doc = await readR2Json<Doc>(KEY, { version: 1, records: [] });
  return doc.records;
}

export class HanbaiError extends Error {}

function check(req: HanbaiRequest) {
  if (!req || typeof req !== "object") throw new HanbaiError("リクエストが不正です");
  if (!req.customer?.trim()) throw new HanbaiError("得意先を入力してください");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.shipDate || "")) throw new HanbaiError("出荷日が不正です");
  if (!Array.isArray(req.lines) || req.lines.length === 0) throw new HanbaiError("商品がありません");
  if (req.lines.length > 200) throw new HanbaiError("1回の出荷は200行までです");
  for (const l of req.lines) {
    if (isManual(l.slug)) {
      // 手入力商品: must already be in stock (checked inside the transaction)
      l.model = String(l.model ?? "").trim();
      if (!l.model) throw new HanbaiError("手入力商品の品番がありません");
      if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 100000) throw new HanbaiError(`数量が不正です: ${l.model}`);
      if (!Number.isFinite(l.unitPrice) || l.unitPrice < 0 || l.unitPrice > 1e9) throw new HanbaiError(`販売単価が不正です: ${l.model}`);
      continue;
    }
    const product = getProductBySlug(l.slug);
    if (!product) throw new HanbaiError(`商品が見つかりません: ${l.slug}`);
    const models = product.models ?? getModelCodesForSlug(l.slug);
    if (models.length ? !models.includes(l.model) : l.model !== "")
      throw new HanbaiError(`型番が見つかりません: ${product.name} ${l.model}`);
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 100000) throw new HanbaiError(`数量が不正です: ${l.model || product.name}`);
    if (!Number.isFinite(l.unitPrice) || l.unitPrice < 0 || l.unitPrice > 1e9) throw new HanbaiError(`販売単価が不正です: ${l.model || product.name}`);
  }
}

/** Take the ordered quantities out of the homepage stock and log the sale. */
export async function shipHanbai(req: HanbaiRequest, operator: { id: string; name: string }): Promise<HanbaiRecord> {
  check(req);

  // stock + log in one all-or-nothing save (lib/r2Tx.ts)
  return transact("money", async (tx) => {
  const stock = await tx.stock();
  const short: string[] = [];
  const lines = req.lines.map((l) => {
    const item = stock.items.find((i) => i.slug === l.slug && i.model === l.model);
    const product = isManual(l.slug) ? { name: item?.name || l.name || l.model, maker: item?.maker || l.maker || "" } : getProductBySlug(l.slug)!;
    const before = item?.stock ?? 0;
    if (l.qty > before) short.push(`${l.model || product.name}（在庫 ${before} / 注文 ${l.qty}）`);
    else item!.stock = before - l.qty;
    return {
      slug: l.slug, model: l.model, name: product.name, maker: product.maker,
      qty: l.qty, unitPrice: Math.round(l.unitPrice), before, after: before - l.qty,
    };
  });
  // Nothing is written if any line is short: the order goes through whole or not at all.
  if (short.length) throw new HanbaiError(`在庫が足りません：${short.join("、")}`);
  stock.updatedAt = new Date().toISOString();

  const doc = await tx.read<Doc>(KEY, { version: 1, records: [] });
  const day = req.shipDate.replaceAll("-", "");
  // max+1 (not count+1): stays unique even if a record is ever removed
  const seq = Math.max(0, ...doc.records.filter((r) => r.id.startsWith(`SO-${day}-`)).map((r) => Number(r.id.slice(-3)) || 0)) + 1;
  const record: HanbaiRecord = {
    id: `SO-${day}-${String(seq).padStart(3, "0")}`,
    createdAt: new Date().toISOString(),
    shipDate: req.shipDate,
    operatorId: operator.id,
    operatorName: operator.name,
    customer: req.customer.trim().slice(0, 80),
    orderNo: req.orderNo?.trim().slice(0, 40) || undefined,
    note: req.note?.trim().slice(0, 500) || undefined,
    lines,
    total: lines.reduce((s, l) => s + l.qty * l.unitPrice, 0),
  };

  tx.write(STOCK_KEY, stock);
  doc.records.unshift(record);
  tx.write(KEY, doc);
  return record;
  });
}
