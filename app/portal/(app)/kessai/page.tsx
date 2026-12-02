"use client";

// 請求・入金 / 支払: 売掛残（得意先）and 買掛残（仕入先）per party, by 締日.

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { yen } from "@/lib/master/types";
import { jd, statusOf, useLedger, type Side } from "@/lib/kessai/useLedger";

export default function Page() {
  return <Suspense><Kessai /></Suspense>;
}

function Kessai() {
  const q = useSearchParams();
  const router = useRouter();
  const side: Side = q.get("side") === "kai" ? "kai" : "uri";
  const { loading, err, ledgers } = useLedger(side);
  const [all, setAll] = useState(false);
  const [kw, setKw] = useState("");

  const rows = useMemo(() => ledgers.filter((l) => (all || l.periods.length) && (!kw || `${l.key}${l.name}${l.party?.kana || ""}`.includes(kw))), [ledgers, all, kw]);
  const sum = useMemo(() => ({
    bal: ledgers.reduce((t, l) => t + l.balance, 0),
    od: ledgers.reduce((t, l) => t + l.overdue, 0),
    cur: ledgers.reduce((t, l) => t + (l.current ? l.current.sales + l.current.tax : 0), 0),
    paid: ledgers.reduce((t, l) => t + (l.current?.paid || 0), 0),
  }), [ledgers]);

  const U = side === "uri";
  const th = "px-3 py-2.5 font-bold";
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-muted">機工マスター</p>
          <h1 className="text-2xl font-black">{U ? "売掛・請求・入金" : "買掛・支払"}</h1>
        </div>
        <Link href={`/portal/kessai/seikyu?side=${side}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-sm font-bold hover:border-ai">
          <Icon name="print" className="h-4 w-4" />{U ? "請求書発行（締日別）" : "支払予定一覧"}
        </Link>
      </div>

      <div className="flex gap-1 rounded-xl border border-line bg-white p-1">
        {([["uri", "売掛（得意先）"], ["kai", "買掛（仕入先）"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => router.replace(k === "uri" ? "/portal/kessai" : "/portal/kessai?side=kai", { scroll: false })}
            className={`flex-1 rounded-lg py-2.5 text-sm font-bold transition ${side === k ? (k === "uri" ? "bg-emerald-700 text-white" : "bg-ai text-white") : "text-muted hover:bg-steel"}`}>{l}</button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[[U ? "売掛残高（税込）" : "買掛残高（税込）", yen(sum.bal), ""], ["うち期日超過", yen(sum.od), sum.od ? "text-red-700" : ""],
          [U ? "今期 売上（締前・税込）" : "今期 仕入（締前・税込）", yen(sum.cur), ""], [U ? "今期 入金" : "今期 支払", yen(sum.paid), ""]].map(([k, v, c]) => (
          <div key={k} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-bold text-muted">{k}</p>
            <p className={`mt-1 font-num text-xl font-black ${c}`}>{v}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <p className="mr-auto font-bold">{U ? "得意先別 売掛残" : "仕入先別 買掛残"}</p>
          <input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="コード・名称で絞込" className="w-48 rounded-lg border border-line px-3 py-1.5 text-sm outline-none focus:border-ai" />
          <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />取引なしも表示</label>
        </div>
        {loading ? <p className="py-10 text-center text-sm text-muted">読み込み中…</p> : err ? <p className="py-10 text-center text-sm text-kohaku">{err}</p> : (
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-steel/60 text-left text-[11px] text-muted">
              <tr>
                <th className={th}>コード</th><th className={th}>{U ? "得意先" : "仕入先"}</th><th className={th}>締・支払条件</th>
                <th className={`${th} text-right`}>前回締 請求額</th><th className={th}>{U ? "入金予定日" : "支払予定日"}</th>
                <th className={`${th} text-right`}>{U ? "締後入金" : "締後支払"}</th><th className={`${th} text-right`}>今期（締前）</th>
                <th className={`${th} text-right`}>現在残高</th><th className={th}>状態</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={9} className="px-3 py-8 text-center text-muted">取引のある{U ? "得意先" : "仕入先"}はありません</td></tr>}
              {rows.map((l) => {
                const st = statusOf(l, side);
                return (
                  <tr key={l.key} className="cursor-pointer border-t border-line hover:bg-steel/40" onClick={() => router.push(`/portal/kessai/${encodeURIComponent(l.key)}?side=${side}`)}>
                    <td className="px-3 py-2 font-num text-muted">{l.key.startsWith("~") ? "未登録" : l.key}</td>
                    <td className="px-3 py-2 font-bold">{l.name}</td>
                    <td className="px-3 py-2 text-xs text-muted">{l.closing}</td>
                    <td className="px-3 py-2 text-right font-num">{l.last ? <>{yen(l.last.total)}<span className="ml-1 text-[10px] text-muted">{jd(l.last.end)}締</span></> : "—"}</td>
                    <td className="px-3 py-2 font-num">{l.last ? jd(l.last.due) : "—"}</td>
                    <td className="px-3 py-2 text-right font-num">{l.current?.paid ? yen(l.current.paid) : "—"}</td>
                    <td className="px-3 py-2 text-right font-num">{l.current && l.current.sales ? yen(l.current.sales + l.current.tax) : "—"}</td>
                    <td className="px-3 py-2 text-right font-num font-bold">{yen(l.balance)}</td>
                    <td className="px-3 py-2"><span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.c}`}>{st.t}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="text-xs text-muted">※ 消費税は請求書（締日）単位で計算（10%、切捨て）。取消伝票は含みません。{U ? "入金" : "支払"}登録は各取引先の画面から。</p>
    </div>
  );
}
