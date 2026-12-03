import "server-only";
import { STOCK_KEY, type StockData } from "@/lib/r2Json";
import { transact } from "@/lib/r2Tx";
import { MasterError } from "@/lib/master/store";
import { isManual, isOrder, receivedOf, type NyukaInput, type ShiireArrival, type ShiireRecord } from "./types";

// 在庫注文 → 仕入: an order made from the 在庫注文 cart does not touch the stock.
// Stock goes in only when the supplier's 納品書 is registered here (partial deliveries allowed).
const K_PO = "portal/shiire.json";
type PoDoc = { version: 1; records: ShiireRecord[] };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || undefined : undefined);

/** Validate + apply one 仕入 to the order and the stock (inside the caller's transaction). */
export function applyArrival(stock: StockData | null, r: ShiireRecord, b: NyukaInput, by: string): ShiireArrival {
  if (!DATE.test(b?.date || "")) throw new MasterError("仕入日が不正です");
  if (!Array.isArray(b.lines)) throw new MasterError("明細がありません");
  const got = receivedOf(r);
  const lines: ShiireArrival["lines"] = [];
  for (const x of b.lines) {
    const l = r.lines[x?.i];
    if (!l) throw new MasterError("明細が不正です");
    const qty = typeof x.qty === "number" && Number.isFinite(x.qty) ? Math.round(x.qty * 100) / 100 : NaN;
    if (!(qty >= 0)) throw new MasterError(`数量が不正です: ${l.model || l.name}`);
    if (qty === 0) continue;
    const left = l.qty - (got[x.i] || 0);
    if (qty > left) throw new MasterError(`注文残を超えています: ${l.model || l.name}（残 ${left} / 入荷 ${qty}）`);
    if (lines.some((y) => y.i === x.i)) throw new MasterError("同じ明細が2回あります");
    const line: ShiireArrival["lines"][number] = { i: x.i, qty };
    if (l.fromStock !== false && l.slug && stock) {
      if (!Number.isInteger(qty)) throw new MasterError(`在庫品の数量は整数で入力してください: ${l.model || l.name}`);
      let item = stock.items.find((it) => it.slug === l.slug && it.model === l.model);
      if (!item) { item = { slug: l.slug, model: l.model, stock: 0 }; stock.items.push(item); }
      if (isManual(l.slug)) { item.name = item.name || l.name || l.model; item.maker = item.maker || l.maker; }
      line.before = item.stock; item.stock += qty; line.after = item.stock;
    }
    lines.push(line);
  }
  if (!lines.length) throw new MasterError("入荷数量を入力してください");
  const a: ShiireArrival = {
    no: Math.max(0, ...(r.arrivals || []).map((x) => x.no)) + 1,
    at: new Date().toISOString(), date: b.date, slipNo: s(b.slipNo, 40), note: s(b.note, 300), by, lines,
  };
  r.arrivals = [...(r.arrivals || []), a];
  if (stock) stock.updatedAt = new Date().toISOString();
  return a;
}

const stockLines = (r: ShiireRecord) => r.lines.some((l) => l.fromStock !== false && l.slug);

/** 仕入登録: register a supplier's 納品書 against a 在庫注文. */
export async function nyukaShiire(id: string, b: NyukaInput, op: { name: string }) {
  return transact("money", async (tx) => {
    const po = await tx.read<PoDoc>(K_PO, { version: 1, records: [] });
    const r = po.records.find((x) => x.id === id);
    if (!r) throw new MasterError("在庫注文が見つかりません");
    if (r.status === "取消") throw new MasterError("この注文は取消済みです");
    if (!isOrder(r)) throw new MasterError("この伝票は在庫注文ではありません（入荷済みの仕入伝票です）");
    const stock = stockLines(r) ? await tx.stock() : null;
    const arrival = applyArrival(stock, r, b, op.name);
    if (stock) tx.write(STOCK_KEY, stock);
    tx.write(K_PO, po);
    return { record: r, arrival };
  });
}

/** 仕入取消: undo one registered 仕入 (e.g. wrong quantity), taking its stock back out. */
export async function cancelArrival(id: string, no: number, op: { name: string }) {
  return transact("money", async (tx) => {
    const po = await tx.read<PoDoc>(K_PO, { version: 1, records: [] });
    const r = po.records.find((x) => x.id === id);
    const a = r?.arrivals?.find((x) => x.no === no);
    if (!r || !a) throw new MasterError("仕入が見つかりません");
    if (a.cancelledAt) throw new MasterError("この仕入はすでに取消済みです");
    const moved = a.lines.filter((l) => l.before !== undefined);
    const stock = moved.length ? await tx.stock() : null;
    if (stock) {
      const short: string[] = [];
      for (const l of moved) {
        const line = r.lines[l.i];
        const item = stock.items.find((it) => it.slug === line.slug && it.model === line.model);
        if (!item || item.stock < l.qty) short.push(`${line.model || line.name}（在庫 ${item?.stock ?? 0}）`);
        else item.stock -= l.qty;
      }
      if (short.length) throw new MasterError(`入庫分がすでに出荷済みのため取消できません：${short.join("、")}`);
      stock.updatedAt = new Date().toISOString();
      tx.write(STOCK_KEY, stock);
    }
    a.cancelledAt = new Date().toISOString();
    a.cancelledBy = op.name;
    tx.write(K_PO, po);
    return { record: r };
  });
}
