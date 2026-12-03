"use client";

// Loads slips + payments + 取引先 and builds one ledger per party.
// side "uri" = 売掛（得意先・売上伝票・入金） / "kai" = 買掛（仕入先・仕入伝票・支払）.

import { useCallback, useEffect, useMemo, useState } from "react";
import { isCustomer, isSupplier, type Torihiki } from "@/lib/master/types";
import { isOrder, type HanbaiRecord, type ShiireRecord } from "@/lib/shiire/types";
import { buildLedger, overdue, parseClosing, todayJst, type LedgerSlip, type Payment, type Period } from "./types";

export type Side = "uri" | "kai";
export type PartyLedger = {
  key: string; // 取引先コード, or "~name" for slips typed without a registered party
  name: string; party?: Torihiki; closing: string;
  periods: Period[]; balance: number; overdue: number; payments: Payment[];
  last?: Period; // latest closed period (the last 請求書)
  current?: Period; // the open period
};

const live = (r: { status?: string }) => r.status !== "取消";
export const keyOf = (code: string | undefined, name: string) => code || `~${name.trim()}`;

export function useLedger(side: Side) {
  const [so, setSo] = useState<HanbaiRecord[] | null>(null);
  const [po, setPo] = useState<ShiireRecord[]>([]);
  const [pays, setPays] = useState<Payment[]>([]);
  const [tori, setTori] = useState<Torihiki[]>([]);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const j = (u: string) => fetch(u, { cache: "no-store" }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || r.statusText); return d; });
    Promise.all([j("/api/portal/hanbai"), j("/api/portal/shiire"), j("/api/portal/kessai"), j("/api/portal/torihiki")])
      .then(([a, b, c, d]) => { setSo((a.records || []).filter(live)); setPo((b.records || []).filter(live)); setPays(c.records || []); setTori(d.items || []); })
      .catch((e) => { setErr(e.message); setSo([]); });
  }, [tick]);

  const ledgers = useMemo<PartyLedger[]>(() => {
    if (!so) return [];
    const today = todayJst();
    const slips = new Map<string, { name: string; list: LedgerSlip[] }>();
    const add = (code: string | undefined, name: string, s: LedgerSlip) => {
      const reg = code ? tori.find((t) => t.code === code) : tori.find((t) => t.name.trim() === name.trim());
      const k = keyOf(reg?.code || code, name);
      const e = slips.get(k) || { name: reg?.name || name, list: [] };
      e.list.push(s); slips.set(k, e);
    };
    if (side === "uri") for (const r of so) add(r.customerCode, r.customer, { id: r.id, date: r.shipDate, amount: r.total, lines: r.lines.map((l) => ({ model: l.model, name: l.name, qty: l.qty, unit: l.unit, price: l.unitPrice })) });
    else for (const r of po) {
      // 仕入 is payable when the goods arrive: 在庫注文 count per 仕入登録, not when ordered
      if (!isOrder(r)) { add(r.supplierCode, r.supplier, { id: r.id, date: r.deliveredOn, amount: r.total, lines: r.lines.map((l) => ({ model: l.model, name: l.name, qty: l.qty, unit: l.unit, price: l.unitCost })) }); continue; }
      for (const a of (r.arrivals || []).filter((x) => !x.cancelledAt)) {
        const ls = a.lines.map((x) => ({ l: r.lines[x.i], qty: x.qty })).filter((x) => x.l);
        add(r.supplierCode, r.supplier, { id: `${r.id}#${a.no}`, date: a.date, amount: Math.round(ls.reduce((s, x) => s + x.qty * x.l.unitCost, 0)),
          lines: ls.map((x) => ({ model: x.l.model, name: x.l.name, qty: x.qty, unit: x.l.unit, price: x.l.unitCost })) });
      }
    }

    const kind = side === "uri" ? "入金" : "支払";
    const myPays = pays.filter((p) => p.kind === kind && live(p));
    const keys = new Set<string>([
      ...tori.filter(side === "uri" ? isCustomer : isSupplier).map((t) => t.code),
      ...slips.keys(), ...myPays.map((p) => p.partyCode),
    ]);
    return [...keys].map((key) => {
      const party = tori.find((t) => t.code === key);
      const s = slips.get(key);
      const name = party?.name || s?.name || myPays.find((p) => p.partyCode === key)?.party || key.replace(/^~/, "");
      const closing = party?.closing || "月末締 翌月末払";
      const pp = myPays.filter((p) => p.partyCode === key);
      const periods = buildLedger(s?.list || [], pp, parseClosing(closing), today);
      const cur = periods.at(-1);
      return {
        key, name, party, closing, periods, payments: pp,
        balance: cur?.total ?? 0, overdue: overdue(periods, today),
        last: [...periods].reverse().find((p) => !p.open), current: cur?.open ? cur : undefined,
      };
    }).sort((a, b) => (b.balance !== 0 ? 1 : 0) - (a.balance !== 0 ? 1 : 0) || a.key.localeCompare(b.key));
  }, [so, po, pays, tori, side]);

  return { loading: !so, err, ledgers, allPayments: pays, reload };
}

export const jd = (d?: string) => (d ? d.slice(5).replace("-", "/") : "—");

export function statusOf(l: PartyLedger, side: Side) {
  const today = todayJst();
  if (l.overdue > 0) return { t: "期日超過", c: "bg-red-100 text-red-700" };
  const last = l.last;
  if (last && last.total > 0) {
    const paidSince = l.periods.filter((p) => p.end > last.end).reduce((t, p) => t + p.paid, 0);
    if (paidSince < last.total) return { t: `${side === "uri" ? "入金" : "支払"}予定 ${jd(last.due)}`, c: last.due <= today ? "bg-amber-100 text-amber-800" : "bg-blue-50 text-ai" };
  }
  if (l.balance === 0 && l.periods.length) return { t: "残なし", c: "bg-emerald-50 text-emerald-700" };
  if (l.balance < 0) return { t: "過入金", c: "bg-purple-50 text-purple-700" };
  return { t: l.periods.length ? "締前" : "取引なし", c: "bg-steel text-muted" };
}
