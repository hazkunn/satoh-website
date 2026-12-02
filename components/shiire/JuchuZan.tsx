"use client";

// 受注残: quotes marked 受注 that have no live 売上伝票 yet (never invoiced, or every linked slip was 取消).

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/portal/ui";
import { totals, yen, type Mitsumori } from "@/lib/master/types";
import type { HanbaiRecord } from "@/lib/shiire/types";

export default function JuchuZan() {
  const [rows, setRows] = useState<Mitsumori[] | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/portal/mitsumori", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/portal/hanbai", { cache: "no-store" }).then((r) => r.json()),
    ]).then(([m, h]) => {
      const live = new Set(((h.records || []) as HanbaiRecord[]).filter((r) => r.status !== "取消").map((r) => r.id));
      setRows(((m.items || []) as Mitsumori[]).filter((q) => q.status === "受注" && !(q.salesIds || []).some((id) => live.has(id))));
    }).catch(() => setRows([]));
  }, []);

  if (!rows || rows.length === 0) return null;
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50">
      <p className="flex items-center gap-2 border-b border-amber-200 px-5 py-3 font-bold text-amber-900"><Icon name="alert" className="h-4 w-4" />受注残（受注済・売上未計上）{rows.length}件</p>
      <div className="divide-y divide-amber-200 text-sm">
        {rows.map((q) => (
          <div key={q.id} className="flex flex-wrap items-center gap-3 px-5 py-2">
            <Link href={`/portal/mitsumori/${q.id}`} className="font-num text-xs text-ai underline">{q.id}</Link>
            <span className="font-num text-xs text-muted">{q.date}</span>
            <span className="font-bold">{q.customerName}</span>
            <span className="flex-1 truncate text-muted">{q.subject}</span>
            <span className="font-num font-bold">{yen(totals(q).sub)}</span>
            <Link href={`/portal/denpyo/new?kind=uriage&from=${q.id}`} className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-800">売上入力</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
