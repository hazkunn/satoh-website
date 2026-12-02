"use client";

// 請求書発行（締日別一覧・一括印刷） / 支払予定一覧（支払月別）.

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { yen } from "@/lib/master/types";
import { todayJst } from "@/lib/kessai/types";
import { jd, useLedger, type Side } from "@/lib/kessai/useLedger";

export default function Page() {
  return <Suspense><Seikyu /></Suspense>;
}

function Seikyu() {
  const side: Side = useSearchParams().get("side") === "kai" ? "kai" : "uri";
  const U = side === "uri";
  const { loading, err, ledgers } = useLedger(side);
  const [pick, setPick] = useState(""); // uri: 締日 YYYY-MM-DD / kai: due month YYYY-MM

  // rows: one per (party, period)
  const all = useMemo(() => ledgers.flatMap((l) => l.periods.map((p) => {
    const paidSince = l.periods.filter((x) => x.end > p.end).reduce((t, x) => t + x.paid, 0);
    return { l, p, rest: Math.max(0, p.total - paidSince) };
  })), [ledgers]);
  const options = useMemo(() => {
    const set = new Set(all.map((r) => (U ? r.p.end : r.p.due.slice(0, 7))));
    return [...set].sort().reverse();
  }, [all, U]);
  const today = todayJst();
  const sel = pick || (U ? options.find((o) => o < today) || options[0] : options.find((o) => o <= today.slice(0, 7)) || options.at(-1)) || "";
  const rows = all.filter((r) => (U ? r.p.end === sel : r.p.due.startsWith(sel)) && (r.p.total !== 0 || r.p.sales || r.p.paid));
  const codes = rows.filter((r) => r.p.total > 0).map((r) => r.l.key);

  const th = "px-3 py-2.5 font-bold";
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`/portal/kessai${U ? "" : "?side=kai"}`} className="text-xs font-bold text-muted hover:text-ai">← {U ? "売掛一覧" : "買掛一覧"}</Link>
          <h1 className="mt-1 text-2xl font-black">{U ? "請求書発行（締日別）" : "支払予定一覧"}</h1>
        </div>
        <div className="flex items-center gap-2">
          <select value={sel} onChange={(e) => setPick(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2 font-num text-sm outline-none focus:border-ai">
            {options.map((o) => <option key={o} value={o}>{U ? `${o.replaceAll("-", "/")} 締` : `${o.replace("-", "年")}月 支払`}</option>)}
          </select>
          {U && codes.length > 0 && (
            <a href={`/portal/print/seikyu/${codes.map(encodeURIComponent).join(",")}?end=${sel}`} target="_blank"
              className="inline-flex items-center gap-2 rounded-full bg-ai px-5 py-2.5 text-sm font-bold text-white hover:bg-ai-deep"><Icon name="print" className="h-4 w-4" />一括印刷（{codes.length}件）</a>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        {loading ? <p className="py-10 text-center text-sm text-muted">読み込み中…</p> : err ? <p className="py-10 text-center text-sm text-kohaku">{err}</p> : (
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-steel/60 text-left text-[11px] text-muted">
              <tr><th className={th}>{U ? "得意先" : "仕入先"}</th><th className={th}>締日</th><th className={`${th} text-right`}>繰越</th><th className={`${th} text-right`}>{U ? "売上" : "仕入"}（税込）</th>
                <th className={`${th} text-right`}>今回請求額</th><th className={th}>期日</th><th className={`${th} text-right`}>未{U ? "入金" : "払"}</th><th className={th} /></tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted">対象はありません</td></tr>}
              {rows.map(({ l, p, rest }) => (
                <tr key={`${l.key}${p.end}`} className="border-t border-line">
                  <td className="px-3 py-2"><Link href={`/portal/kessai/${encodeURIComponent(l.key)}?side=${side}`} className="font-bold hover:text-ai">{l.name}</Link><span className="ml-2 text-[11px] text-muted">{l.closing}</span></td>
                  <td className="px-3 py-2 font-num">{p.end.replaceAll("-", "/")}{p.open && <span className="ml-1 rounded bg-steel px-1.5 text-[10px] font-bold text-muted">締前</span>}</td>
                  <td className="px-3 py-2 text-right font-num">{yen(p.carry)}</td>
                  <td className="px-3 py-2 text-right font-num">{yen(p.sales + p.tax)}</td>
                  <td className="px-3 py-2 text-right font-num font-bold">{yen(p.total)}</td>
                  <td className={`px-3 py-2 font-num ${rest && p.due < today ? "font-bold text-red-700" : ""}`}>{jd(p.due)}</td>
                  <td className="px-3 py-2 text-right font-num">{rest ? yen(rest) : <span className="text-emerald-700">済</span>}</td>
                  <td className="px-3 py-2 text-right">
                    {U && <a href={`/portal/print/seikyu/${encodeURIComponent(l.key)}?end=${p.end}`} target="_blank" className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] font-bold hover:border-ai"><Icon name="print" className="h-3.5 w-3.5" />請求書</a>}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot><tr className="border-t-2 border-line font-bold"><td className="px-3 py-2" colSpan={4}>合計</td>
                <td className="px-3 py-2 text-right font-num">{yen(rows.reduce((t, r) => t + r.p.total, 0))}</td><td />
                <td className="px-3 py-2 text-right font-num">{yen(rows.reduce((t, r) => t + r.rest, 0))}</td><td /></tr></tfoot>
            )}
          </table>
        )}
      </div>
      {!U && <p className="text-xs text-muted">※ 仕入先から届く請求書と、この締日別の金額を照合してから支払登録してください。</p>}
    </div>
  );
}
