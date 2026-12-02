"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { MITSUMORI_STATUSES, STATUS_STYLE, totals, yen, type Mitsumori, type MitsumoriStatus } from "@/lib/master/types";


export default function MitsumoriList() {
  const router = useRouter();
  const [items, setItems] = useState<Mitsumori[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [st, setSt] = useState<"すべて" | MitsumoriStatus>("すべて");

  useEffect(() => {
    fetch("/api/portal/mitsumori", { cache: "no-store" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d; })
      .then((d) => setItems(d.items)).catch((e) => { setError(e.message); setItems([]); });
  }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (items || [])
      .filter((m) => st === "すべて" || m.status === st)
      .filter((m) => !s || [m.id, m.customerName, m.subject, m.operatorName, ...m.lines.flatMap((l) => [l.model, l.name, l.maker, l.supplierName || ""])].some((x) => x.toLowerCase().includes(s)));
  }, [items, q, st]);

  const count = (s: MitsumoriStatus) => (items || []).filter((m) => m.status === s).length;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-muted">機工マスター</p>
          <h1 className="text-2xl font-black">見積入力・見積依頼</h1>
        </div>
        <Link href="/portal/mitsumori/new" className="inline-flex items-center gap-2 rounded-full bg-ai px-5 py-2.5 text-sm font-bold text-white hover:bg-ai-deep">
          <Icon name="plus" className="h-4 w-4" />新規見積
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
        <div className="relative min-w-64 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="見積番号・得意先・件名・品番・仕入先で検索"
            className="w-full rounded-lg border border-line bg-steel py-2 pl-9 pr-3 text-sm outline-none focus:border-ai focus:bg-white" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["すべて", ...MITSUMORI_STATUSES] as const).map((s) => (
            <button key={s} onClick={() => setSt(s)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${st === s ? "bg-ai text-white" : "bg-steel text-muted hover:bg-line"}`}>
              {s}{s !== "すべて" && items && <span className="ml-1 font-num opacity-70">{count(s)}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-line bg-steel/60 text-left text-[11px] tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2.5 font-bold">見積番号</th><th className="px-3 font-bold">見積日</th><th className="px-3 font-bold">得意先</th>
              <th className="px-3 font-bold">件名</th><th className="px-3 font-bold">状態</th><th className="px-3 font-bold">担当</th>
              <th className="px-3 text-right font-bold">品目</th><th className="px-3 text-right font-bold">見積金額（税抜）</th><th className="px-4 text-right font-bold">粗利率</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items === null ? (
              <tr><td colSpan={9} className="py-10 text-center text-muted">読み込み中…</td></tr>
            ) : shown.map((m) => {
              const t = totals(m);
              return (
                <tr key={m.id} onClick={() => router.push(`/portal/mitsumori/${m.id}`)} className="cursor-pointer hover:bg-blue-50/60">
                  <td className="px-4 py-3 font-num font-bold text-ai">{m.id}</td>
                  <td className="px-3 font-num">{m.date}</td>
                  <td className="px-3 font-bold">{m.customerName}</td>
                  <td className="px-3">{m.subject}</td>
                  <td className="px-3"><span className={`rounded px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[m.status]}`}>{m.status}</span></td>
                  <td className="px-3">{m.operatorName}</td>
                  <td className="px-3 text-right font-num">{m.lines.length}</td>
                  <td className="px-3 text-right font-num font-bold">{t.sub ? yen(t.sub) : "—"}</td>
                  <td className="px-4 text-right font-num">{t.sub && t.cost ? `${t.rate}%` : "—"}</td>
                </tr>
              );
            })}
            {items && shown.length === 0 && (
              <tr><td colSpan={9} className="py-10 text-center text-muted">{error || (items.length ? "該当する見積はありません" : "まだ見積はありません。「新規見積」から作成できます。")}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
