import "server-only";
import { readR2Json } from "@/lib/r2Json";
import { updateJson } from "@/lib/r2Tx";
import { MasterError } from "@/lib/master/store";
import { METHODS, type PayKind, type Payment } from "./types";

// 入金・支払 records (R2 portal/kessai.json). Cancelling keeps the record, marked 取消.
const K = "portal/kessai.json";
type Doc = { version: 1; records: Payment[] };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const s = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function listPayments(): Promise<Payment[]> {
  return (await readR2Json<Doc>(K, { version: 1, records: [] })).records;
}

export async function savePayment(b: Partial<Payment>, op: { id: string; name: string }): Promise<Payment> {
  const kind: PayKind = b.kind === "支払" ? "支払" : "入金";
  const partyCode = s(b.partyCode, 90), party = s(b.party, 80);
  if (!partyCode || !party) throw new MasterError("取引先を選んでください");
  const date = s(b.date, 10);
  if (!DATE.test(date)) throw new MasterError("日付が不正です");
  const amount = typeof b.amount === "number" && Number.isFinite(b.amount) ? Math.round(b.amount) : NaN;
  const fee = typeof b.fee === "number" && Number.isFinite(b.fee) && b.fee > 0 ? Math.round(b.fee) : undefined;
  if (!(Math.abs(amount) > 0 || fee) || Math.abs(amount) > 1e10) throw new MasterError(`${kind}額を入力してください`);
  const method = (METHODS as readonly string[]).includes(s(b.method)) ? s(b.method) : "振込";
  return updateJson<Doc, Payment>("money", K, { version: 1, records: [] }, (doc) => {
  const prefix = kind === "入金" ? "NK" : "SH";
  const day = date.replaceAll("-", "");
  const used = doc.records.filter((r) => r.id.startsWith(`${prefix}-${day}-`)).map((r) => Number(r.id.slice(-3)));
  const rec: Payment = {
    id: `${prefix}-${day}-${String((used.length ? Math.max(...used) : 0) + 1).padStart(3, "0")}`,
    kind, partyCode, party, date, amount: amount || 0, fee, method, note: s(b.note, 200) || undefined,
    operatorId: op.id, operatorName: op.name, createdAt: new Date().toISOString(), status: "有効",
  };
  doc.records.unshift(rec);
  return rec;
  });
}

export async function cancelPayment(id: string, op: { id: string; name: string }) {
  return updateJson<Doc, Payment>("money", K, { version: 1, records: [] }, (doc) => {
  const r = doc.records.find((x) => x.id === id);
  if (!r) throw new MasterError("記録が見つかりません");
  if (r.status === "取消") throw new MasterError("すでに取消済みです");
  r.status = "取消"; r.cancelledAt = new Date().toISOString(); r.cancelledBy = op.name;
  return r;
  });
}
