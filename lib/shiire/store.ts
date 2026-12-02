import "server-only";
import { readR2Json, STOCK_KEY } from "@/lib/r2Json";
import { transact } from "@/lib/r2Tx";
import { getModelCodesForSlug, getProductBySlug } from "@/lib/inventory";
import { isManual, type ShiireRecord, type ShiireRequest } from "./types";

// Purchase (仕入) records live next to the stock document in R2.
const KEY = "portal/shiire.json";
type Doc = { version: 1; records: ShiireRecord[] };

export async function listShiire(): Promise<ShiireRecord[]> {
  const doc = await readR2Json<Doc>(KEY, { version: 1, records: [] });
  return doc.records;
}

export class ShiireError extends Error {}

function check(req: ShiireRequest) {
  if (!req || typeof req !== "object") throw new ShiireError("リクエストが不正です");
  if (!req.supplier?.trim()) throw new ShiireError("仕入先を入力してください");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.deliveredOn || "")) throw new ShiireError("納品日が不正です");
  if (!Array.isArray(req.lines) || req.lines.length === 0) throw new ShiireError("商品がありません");
  if (req.lines.length > 200) throw new ShiireError("1回の入庫は200行までです");
  for (const l of req.lines) {
    if (isManual(l.slug)) {
      // 手入力商品 (new item, not in the catalogue): 品番 + 品名 are required
      l.model = String(l.model ?? "").trim().slice(0, 80);
      l.name = String(l.name ?? "").trim().slice(0, 120);
      l.maker = String(l.maker ?? "").trim().slice(0, 60);
      if (!l.model) throw new ShiireError("手入力商品の品番を入力してください");
      if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 100000) throw new ShiireError(`数量が不正です: ${l.model}`);
      if (!Number.isFinite(l.unitCost) || l.unitCost < 0 || l.unitCost > 1e9) throw new ShiireError(`仕入単価が不正です: ${l.model}`);
      continue;
    }
    const product = getProductBySlug(l.slug);
    if (!product) throw new ShiireError(`商品が見つかりません: ${l.slug}`);
    const models = product.models ?? getModelCodesForSlug(l.slug);
    if (models.length ? !models.includes(l.model) : l.model !== "")
      throw new ShiireError(`型番が見つかりません: ${product.name} ${l.model}`);
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 100000) throw new ShiireError(`数量が不正です: ${l.model || product.name}`);
    if (!Number.isFinite(l.unitCost) || l.unitCost < 0 || l.unitCost > 1e9) throw new ShiireError(`仕入単価が不正です: ${l.model || product.name}`);
  }
}

/** Add the received quantities to the homepage stock and log the purchase. */
export async function receiveShiire(req: ShiireRequest, operator: { id: string; name: string }): Promise<ShiireRecord> {
  check(req);

  // stock + log in one all-or-nothing save (lib/r2Tx.ts)
  return transact("money", async (tx) => {
  const stock = await tx.stock();
  const lines = req.lines.map((l) => {
    let item = stock.items.find((i) => i.slug === l.slug && i.model === l.model);
    if (isManual(l.slug) && !item && !l.name) throw new ShiireError(`新しい手入力商品は品名も入力してください: ${l.model}`);
    if (!item) {
      item = { slug: l.slug, model: l.model, stock: 0 };
      stock.items.push(item);
    }
    if (isManual(l.slug)) {
      // keep the registered name/maker; fill them in if this is the first time
      item.name = item.name || l.name;
      item.maker = item.maker || l.maker;
    }
    const product = isManual(l.slug) ? { name: item.name || l.model, maker: item.maker || "" } : getProductBySlug(l.slug)!;
    const before = item.stock;
    item.stock = before + l.qty;
    return {
      slug: l.slug, model: l.model, name: product.name, maker: product.maker,
      qty: l.qty, unitCost: Math.round(l.unitCost), before, after: item.stock,
    };
  });
  stock.updatedAt = new Date().toISOString();

  const doc = await tx.read<Doc>(KEY, { version: 1, records: [] });
  const day = req.deliveredOn.replaceAll("-", "");
  // max+1 (not count+1): stays unique even if a record is ever removed
  const seq = Math.max(0, ...doc.records.filter((r) => r.id.startsWith(`PO-${day}-`)).map((r) => Number(r.id.slice(-3)) || 0)) + 1;
  const record: ShiireRecord = {
    id: `PO-${day}-${String(seq).padStart(3, "0")}`,
    createdAt: new Date().toISOString(),
    deliveredOn: req.deliveredOn,
    operatorId: operator.id,
    operatorName: operator.name,
    supplier: req.supplier.trim().slice(0, 80),
    slipNo: req.slipNo?.trim().slice(0, 40) || undefined,
    note: req.note?.trim().slice(0, 500) || undefined,
    lines,
    total: lines.reduce((s, l) => s + l.qty * l.unitCost, 0),
  };

  tx.write(STOCK_KEY, stock);
  doc.records.unshift(record);
  tx.write(KEY, doc);
  return record;
  });
}
