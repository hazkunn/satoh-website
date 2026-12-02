// 入金・支払 and the 売掛 / 買掛 ledger (締め・請求) — client-safe.
// Tax is computed once per billing period (one rounding per 請求書, as under the invoice system).

import { TAX } from "@/lib/shiire/types";

export type PayKind = "入金" | "支払";
export const METHODS = ["振込", "現金", "手形", "でんさい", "相殺", "小切手", "その他"] as const;

export type Payment = {
  id: string; // NK-YYYYMMDD-NNN (入金) / SH-YYYYMMDD-NNN (支払)
  kind: PayKind;
  partyCode: string;
  party: string;
  date: string; // YYYY-MM-DD
  amount: number; // 入金額 / 支払額
  fee?: number; // 振込手数料（先方負担で差引かれた分など、残高から一緒に消す額）
  method: string;
  note?: string;
  operatorId: string;
  operatorName: string;
  createdAt: string;
  status?: "有効" | "取消";
  cancelledAt?: string;
  cancelledBy?: string;
};

export type Closing = { day: number; payMonths: number; payDay: number }; // day/payDay 31 = 末

/** "月末締 翌月末払" / "20日締 翌月20日払" / "月末締 翌々月10日払" → numbers. Unknown parts default to 月末締 翌月末払. */
export function parseClosing(s?: string): Closing {
  const c = (s || "").match(/(\d+|末)日?締/);
  const p = (s || "").match(/(翌々月|翌月|当月)(\d+|末)日?払/);
  const n = (v?: string) => (!v || v === "末" ? 31 : Math.min(31, Math.max(1, Number(v))));
  return { day: n(c?.[1]), payMonths: p ? (p[1] === "翌々月" ? 2 : p[1] === "当月" ? 0 : 1) : 1, payDay: n(p?.[2]) };
}

const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12
const fmt = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const parts = (s: string) => s.split("-").map(Number) as [number, number, number];
const addMonths = (y: number, m: number, k: number): [number, number] => { const t = y * 12 + (m - 1) + k; return [Math.floor(t / 12), (t % 12) + 1]; };
const dayIn = (y: number, m: number, d: number) => Math.min(d, lastDay(y, m));

/** The 締日 whose period contains this date. */
export function closingOf(date: string, day: number) {
  const [y, m, d] = parts(date);
  const c = dayIn(y, m, day);
  if (d <= c) return fmt(y, m, c);
  const [ny, nm] = addMonths(y, m, 1);
  return fmt(ny, nm, dayIn(ny, nm, day));
}
const nextClosing = (end: string, day: number) => { const [y, m] = parts(end); const [ny, nm] = addMonths(y, m, 1); return fmt(ny, nm, dayIn(ny, nm, day)); };
const prevClosing = (end: string, day: number) => { const [y, m] = parts(end); const [py, pm] = addMonths(y, m, -1); return fmt(py, pm, dayIn(py, pm, day)); };
const nextDay = (s: string) => new Date(Date.parse(`${s}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);

export function dueOf(end: string, c: Closing) {
  const [y, m] = parts(end);
  const [ny, nm] = addMonths(y, m, c.payMonths);
  return fmt(ny, nm, dayIn(ny, nm, c.payDay));
}

export type LedgerSlip = { id: string; date: string; amount: number; lines: { model: string; name: string; qty: number; unit?: string; price: number }[] };
export type LedgerPay = Pick<Payment, "id" | "date" | "amount" | "fee" | "method" | "note">;

export type Period = {
  start: string; end: string; due: string; open: boolean; // open = 締日 not reached yet
  prev: number; // 前回請求額
  paid: number; // 今回入金（手数料含む）
  carry: number; // 繰越金額
  sales: number; tax: number; // 今回お買上（税抜）・消費税
  total: number; // 今回請求額
  slips: LedgerSlip[]; pays: LedgerPay[];
};

/** Billing periods from the first transaction up to the period containing `today` (oldest first). */
export function buildLedger(slips: LedgerSlip[], pays: LedgerPay[], closing: Closing, today: string): Period[] {
  const dates = [...slips.map((s) => s.date), ...pays.map((p) => p.date)];
  if (!dates.length) return [];
  const first = closingOf(dates.reduce((a, b) => (a < b ? a : b)), closing.day);
  const lastTx = closingOf(dates.reduce((a, b) => (a > b ? a : b)), closing.day);
  const nowEnd = closingOf(today, closing.day);
  const last = lastTx > nowEnd ? lastTx : nowEnd;
  const out: Period[] = [];
  let prev = 0;
  for (let end = first; end <= last; end = nextClosing(end, closing.day)) {
    const start = nextDay(prevClosing(end, closing.day));
    const inP = <T extends { date: string }>(x: T) => x.date >= start && x.date <= end;
    const ps = slips.filter(inP).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    const py = pays.filter(inP).sort((a, b) => a.date.localeCompare(b.date));
    const paid = py.reduce((t, p) => t + p.amount + (p.fee || 0), 0);
    const sales = ps.reduce((t, s) => t + s.amount, 0);
    const tax = Math.floor(sales * TAX);
    const carry = prev - paid;
    const total = carry + sales + tax;
    out.push({ start, end, due: dueOf(end, closing), open: end >= today, prev, paid, carry, sales, tax, total, slips: ps, pays: py });
    prev = total;
  }
  return out;
}

/** Overdue part: amounts billed with a passed due date that later payments have not covered yet. */
export function overdue(periods: Period[], today: string) {
  const closed = periods.filter((p) => !p.open && p.due < today);
  if (!closed.length) return 0;
  const p = closed[closed.length - 1];
  const paidSince = periods.filter((x) => x.end > p.end).reduce((t, x) => t + x.paid, 0);
  return Math.max(0, p.total - paidSince);
}

export const todayJst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
