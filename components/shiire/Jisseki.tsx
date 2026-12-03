"use client";

// 売上仕入実績 / 売上日計月計: per month, 売上・原価・粗利 by 得意先 and 仕入 by 仕入先 (取消 excluded).

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/portal/ui";
import { yen } from "@/lib/master/types";
import { poBookings, type HanbaiRecord, type ShiireRecord } from "@/lib/shiire/types";

const live = (r: { status?: string }) => r.status !== "取消";
const pct = (g: number, s: number) => (s ? `${Math.round((g / s) * 1000) / 10}%` : "—");

export default function Jisseki() {
  const [so, setSo] = useState<HanbaiRecord[] | null>(null);
  const [po, setPo] = useState<ShiireRecord[]>([]);
  const [err, setErr] = useState("");
  const [month, setMonth] = useState(() => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7));

  useEffect(() => {
    Promise.all([
      fetch("/api/portal/hanbai", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/portal/shiire", { cache: "no-store" }).then((r) => r.json()),
    ]).then(([a, b]) => { setSo((a.records || []).filter(live)); setPo((b.records || []).filter(live)); })
      .catch((e) => { setErr(e.message); setSo([]); });
  }, []);

  const months = useMemo(() => {
    const set = new Set<string>([month, ...(so || []).map((r) => r.shipDate.slice(0, 7)), ...po.flatMap((r) => poBookings(r).map((b) => b.date.slice(0, 7)))]);
    return [...set].sort().reverse();
  }, [so, po, month]);

  const data = useMemo(() => {
    const cust = new Map<string, { name: string; n: number; sales: number; cost: number; costed: number; uncosted: number }>();
    for (const r of (so || []).filter((x) => x.shipDate.startsWith(month))) {
      const key = r.customer.trim();
      const c = cust.get(key) || { name: r.customer, n: 0, sales: 0, cost: 0, costed: 0, uncosted: 0 };
      c.n++;
      for (const l of r.lines) {
        const amt = Math.round(l.unitPrice * l.qty);
        c.sales += amt;
        if (l.cost !== undefined) { c.cost += Math.round(l.cost * l.qty); c.costed += amt; } else c.uncosted += amt;
      }
      cust.set(key, c);
    }
    const sup = new Map<string, { name: string; n: number; total: number; direct: number }>();
    // 仕入 counts when it arrives (在庫注文: each 仕入登録 on its own date)
    const books = po.flatMap((r) => poBookings(r).filter((b) => b.date.startsWith(month)).map((b) => ({ r, ...b })));
    for (const { r, amount } of books) {
      const key = r.supplier.trim();
      const s = sup.get(key) || { name: r.supplier, n: 0, total: 0, direct: 0 };
      s.n++; s.total += amount; if (r.linkedSo) s.direct += amount;
      sup.set(key, s);
    }
    // 日計
    const days = new Map<string, { sales: number; buy: number }>();
    for (const r of (so || []).filter((x) => x.shipDate.startsWith(month))) { const d = days.get(r.shipDate) || { sales: 0, buy: 0 }; d.sales += r.total; days.set(r.shipDate, d); }
    for (const b of books) { const d = days.get(b.date) || { sales: 0, buy: 0 }; d.buy += b.amount; days.set(b.date, d); }
    const c = [...cust.values()].sort((a, b) => b.sales - a.sales);
    return {
      cust: c, sup: [...sup.values()].sort((a, b) => b.total - a.total), days: [...days.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      sales: c.reduce((t, x) => t + x.sales, 0), cost: c.reduce((t, x) => t + x.cost, 0), costed: c.reduce((t, x) => t + x.costed, 0),
      uncosted: c.reduce((t, x) => t + x.uncosted, 0), buy: [...sup.values()].reduce((t, x) => t + x.total, 0),
    };
  }, [so, po, month]);

  if (!so) return <p className="py-10 text-center text-sm text-muted">読み込み中…</p>;
  if (err) return <p className="py-10 text-center text-sm text-kohaku">{err}</p>;

  const th = "px-3 py-2.5 font-bold";
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-5 py-4">
        <h2 className="mr-auto flex items-center gap-2 font-bold"><Icon name="chart" className="h-4 w-4 text-ai" />売上仕入実績（月計）</h2>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-lg border border-line px-3 py-2 font-num text-sm outline-none focus:border-ai">
          {months.map((m) => <option key={m} value={m}>{m.replace("-", "年")}月</option>)}
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["売上金額（税抜）", yen(data.sales)], ["粗利（原価入力分）", data.costed ? `${yen(data.costed - data.cost)}（${pct(data.costed - data.cost, data.costed)}）` : "—"], ["仕入金額（税抜）", yen(data.buy)], ["原価未入力の売上", yen(data.uncosted)]].map(([k, v], i) => (
          <div key={k} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-bold text-muted">{k}</p>
            <p className={`mt-1 font-num text-xl font-black ${i === 3 && data.uncosted ? "text-amber-700" : ""}`}>{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <p className="border-b border-line px-5 py-3 font-bold">得意先別 売上・粗利</p>
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-steel/60 text-left text-[11px] text-muted"><tr><th className={th}>得意先</th><th className={`${th} text-right`}>伝票</th><th className={`${th} text-right`}>売上</th><th className={`${th} text-right`}>粗利</th><th className={`${th} text-right`}>粗利率</th></tr></thead>
            <tbody>
              {data.cust.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-muted">この月の売上はありません</td></tr>}
              {data.cust.map((c) => (
                <tr key={c.name} className="border-t border-line">
                  <td className="px-3 py-2 font-bold">{c.name}</td><td className="px-3 py-2 text-right font-num">{c.n}</td>
                  <td className="px-3 py-2 text-right font-num font-bold">{yen(c.sales)}</td>
                  <td className="px-3 py-2 text-right font-num">{c.costed ? yen(c.costed - c.cost) : "—"}{c.uncosted > 0 && <span className="ml-1 text-[10px] text-amber-700" title="原価未入力の明細あり">※</span>}</td>
                  <td className="px-3 py-2 text-right font-num text-muted">{pct(c.costed - c.cost, c.costed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-5">
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <p className="border-b border-line px-5 py-3 font-bold">仕入先別 仕入</p>
            <table className="w-full min-w-[420px] text-sm">
              <thead className="bg-steel/60 text-left text-[11px] text-muted"><tr><th className={th}>仕入先</th><th className={`${th} text-right`}>伝票</th><th className={`${th} text-right`}>仕入</th><th className={`${th} text-right`}>うち直送</th></tr></thead>
              <tbody>
                {data.sup.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-center text-muted">この月の仕入はありません</td></tr>}
                {data.sup.map((s) => (
                  <tr key={s.name} className="border-t border-line">
                    <td className="px-3 py-2 font-bold">{s.name}</td><td className="px-3 py-2 text-right font-num">{s.n}</td>
                    <td className="px-3 py-2 text-right font-num font-bold">{yen(s.total)}</td><td className="px-3 py-2 text-right font-num text-muted">{s.direct ? yen(s.direct) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <p className="border-b border-line px-5 py-3 font-bold">日計</p>
            <table className="w-full text-sm">
              <thead className="bg-steel/60 text-left text-[11px] text-muted"><tr><th className={th}>日付</th><th className={`${th} text-right`}>売上</th><th className={`${th} text-right`}>仕入</th></tr></thead>
              <tbody>
                {data.days.length === 0 && <tr><td colSpan={3} className="px-3 py-6 text-center text-muted">—</td></tr>}
                {data.days.map(([d, v]) => (
                  <tr key={d} className="border-t border-line"><td className="px-3 py-1.5 font-num">{d}</td><td className="px-3 py-1.5 text-right font-num">{v.sales ? yen(v.sales) : "—"}</td><td className="px-3 py-1.5 text-right font-num">{v.buy ? yen(v.buy) : "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
