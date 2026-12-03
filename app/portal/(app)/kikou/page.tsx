"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { lastCost, lastPrice, margin, products, yen, type Product } from "@/lib/portal/data";
import { Icon } from "@/components/portal/ui";
import Link from "next/link";
import ShiireHistory from "@/components/shiire/ShiireHistory";
import Jisseki from "@/components/shiire/Jisseki";
import JuchuZan from "@/components/shiire/JuchuZan";

export default function KikouPage() {
  return (
    <Suspense>
      <Kikou />
    </Suspense>
  );
}

function Kikou() {
  const params = useSearchParams();
  const router = useRouter();
  const code = params.get("code");
  const t = params.get("tab");
  const tab = t === "shiire" || t === "jisseki" ? t : "hanbai";
  const selected = products.find((p) => p.code === code) || null;
  const go = (q: string) => router.replace(`/portal/kikou${q}`, { scroll: false });

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-muted">機工マスター</p>
          <h1 className="text-2xl font-black">売上・仕入</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/portal/mitsumori/new" className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-sm font-bold hover:border-ai">
            <Icon name="doc" className="h-4 w-4" />新規見積
          </Link>
          <Link href="/portal/denpyo/new?kind=uriage" className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
            <Icon name="plus" className="h-4 w-4" />売上入力
          </Link>
          <Link href="/portal/denpyo/new?kind=shiire" className="inline-flex items-center gap-2 rounded-full bg-ai px-5 py-2.5 text-sm font-bold text-white hover:bg-ai-deep">
            <Icon name="plus" className="h-4 w-4" />仕入入力
          </Link>
          <Link href="/inventory?hanbai=1" className="inline-flex items-center gap-2 rounded-full border-2 border-emerald-700 bg-white px-5 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50">
            <Icon name="cart" className="h-4 w-4" />受注（出庫）
          </Link>
          <Link href="/inventory?shiire=1" className="inline-flex items-center gap-2 rounded-full border-2 border-ai bg-white px-5 py-2 text-sm font-bold text-ai hover:bg-sky-50">
            <Icon name="cart" className="h-4 w-4" />在庫注文
          </Link>
        </div>
      </div>

      <JuchuZan />

      <div className="flex gap-1 rounded-xl border border-line bg-white p-1">
        {([["hanbai", "売上"], ["shiire", "仕入"], ["jisseki", "実績（月計）"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => go(k === "hanbai" ? "" : `?tab=${k}`)}
            className={`flex-1 rounded-lg py-2.5 text-sm font-bold transition ${tab === k ? (k === "hanbai" ? "bg-emerald-700 text-white" : k === "shiire" ? "bg-ai text-white" : "bg-ink text-white") : "text-muted hover:bg-steel"}`}>{l}</button>
        ))}
      </div>

      {tab === "jisseki" ? <Jisseki /> : <ShiireHistory key={tab} id={tab} kind={tab} />}

      {selected && <Drawer p={selected} onClose={() => go(tab === "hanbai" ? "" : `?tab=${tab}`)} />}
    </div>
  );
}

function Drawer({ p, onClose }: { p: Product; onClose: () => void }) {
  const [tab, setTab] = useState<"buy" | "sell">("buy");
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const mg = margin(p);
  const totalSold = p.sales.reduce((s, x) => s + x.qty, 0);
  const revenue = p.sales.reduce((s, x) => s + x.qty * x.price, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-ai-deep px-6 py-5 text-white">
          <div>
            <p className="text-xs text-blue-200">{p.maker} · {p.category} · 棚 {p.location}</p>
            <p className="mt-1 font-mono text-2xl font-bold">{p.code}</p>
            <p className="text-sm text-blue-100">{p.name}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10"><Icon name="x" className="h-5 w-5" /></button>
        </div>

        <div className="grid grid-cols-3 gap-px bg-line">
          <Mini label="在庫" value={`${p.stock}${p.unit}`} warn={p.stock < p.reorder} sub={`発注点 ${p.reorder}`} />
          <Mini label="粗利率" value={`${mg}%`} sub={`${yen(lastPrice(p) - lastCost(p))} / ${p.unit}`} />
          <Mini label="累計販売" value={`${totalSold}${p.unit}`} sub={yen(revenue)} />
        </div>

        <div className="p-6">
          <p className="text-xs font-bold tracking-wider text-muted">単価推移（仕入 / 売価）</p>
          <PriceChart p={p} />

          <div className="mt-6 flex gap-1 rounded-xl bg-steel p-1">
            {([["buy", `仕入履歴（${p.purchases.length}）`], ["sell", `販売履歴（${p.sales.length}）`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${tab === k ? "bg-white shadow" : "text-muted"}`}>{l}</button>
            ))}
          </div>
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-[11px] text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-bold">日付</th>
                <th className="font-bold">{tab === "buy" ? "仕入先" : "得意先"}</th>
                <th className="text-right font-bold">数量</th>
                <th className="text-right font-bold">単価</th>
                <th className="text-right font-bold">金額</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(tab === "buy"
                ? p.purchases.map((x) => ({ d: x.date, who: x.supplier, q: x.qty, u: x.cost }))
                : p.sales.map((x) => ({ d: x.date, who: x.customer, q: x.qty, u: x.price }))
              ).map((r, i) => (
                <tr key={i}>
                  <td className="py-2.5 font-num text-muted">{r.d.replaceAll("-", "/")}</td>
                  <td>{r.who}</td>
                  <td className="text-right font-num">{r.q}</td>
                  <td className="text-right font-num">{yen(r.u)}</td>
                  <td className="text-right font-num font-semibold">{yen(r.q * r.u)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 flex gap-2">
            <button className="flex-1 rounded-full bg-kohaku py-2.5 text-sm font-bold text-white hover:bg-kohaku-dark">見積書を作成</button>
            <button className="flex-1 rounded-full border border-line py-2.5 text-sm font-bold hover:border-ai">発注依頼</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Mini({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return (
    <div className="bg-white px-5 py-4">
      <p className="text-[11px] font-bold text-muted">{label}</p>
      <p className={`mt-1 font-num text-xl font-bold ${warn ? "text-kohaku" : ""}`}>{value}</p>
      <p className="text-[11px] text-muted">{sub}</p>
    </div>
  );
}

function PriceChart({ p }: { p: Product }) {
  const pts = [
    ...p.purchases.map((x) => ({ t: Date.parse(x.date), v: x.cost, k: "buy" as const })),
    ...p.sales.map((x) => ({ t: Date.parse(x.date), v: x.price, k: "sell" as const })),
  ];
  const W = 480, H = 160, P = 28;
  const t0 = Math.min(...pts.map((x) => x.t)), t1 = Math.max(...pts.map((x) => x.t));
  const v0 = Math.min(...pts.map((x) => x.v)) * 0.92, v1 = Math.max(...pts.map((x) => x.v)) * 1.04;
  const X = (t: number) => P + ((t - t0) / Math.max(1, t1 - t0)) * (W - P * 2);
  const Y = (v: number) => H - P + -((v - v0) / Math.max(1, v1 - v0)) * (H - P * 2);
  const line = (k: "buy" | "sell") =>
    pts.filter((x) => x.k === k).sort((a, b) => a.t - b.t).map((x, i) => `${i ? "L" : "M"}${X(x.t).toFixed(1)},${Y(x.v).toFixed(1)}`).join(" ");
  const fmt = (t: number) => { const d = new Date(t); return `${d.getUTCFullYear() % 100}/${d.getUTCMonth() + 1}`; };

  return (
    <div className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={P} x2={W - P} y1={P + f * (H - P * 2)} y2={P + f * (H - P * 2)} stroke="currentColor" className="text-line" strokeDasharray="3 3" />
            <text x={2} y={P + f * (H - P * 2) + 3} className="fill-muted text-[9px]">{Math.round(v1 - f * (v1 - v0)).toLocaleString()}</text>
          </g>
        ))}
        <path d={line("buy")} fill="none" stroke="#1a2945" strokeWidth={2} />
        <path d={line("sell")} fill="none" stroke="#c8102e" strokeWidth={2} />
        {pts.map((x, i) => (
          <circle key={i} cx={X(x.t)} cy={Y(x.v)} r={3.5} fill="white" stroke={x.k === "buy" ? "#1a2945" : "#c8102e"} strokeWidth={2} />
        ))}
        <text x={P} y={H - 6} className="fill-muted text-[9px]">{fmt(t0)}</text>
        <text x={W - P} y={H - 6} textAnchor="end" className="fill-muted text-[9px]">{fmt(t1)}</text>
      </svg>
      <div className="mt-1 flex gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-ai" />仕入単価</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-kohaku" />売価</span>
      </div>
    </div>
  );
}
