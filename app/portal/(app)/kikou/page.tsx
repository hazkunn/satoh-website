"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { lastCost, lastPrice, margin, products, yen, type Product } from "@/lib/portal/data";
import { Icon } from "@/components/portal/ui";
import Link from "next/link";
import ShiireHistory from "@/components/shiire/ShiireHistory";

export default function KikouPage() {
  return (
    <Suspense>
      <Kikou />
    </Suspense>
  );
}

type SortKey = "code" | "stock" | "cost" | "price" | "margin";

function Kikou() {
  const params = useSearchParams();
  const router = useRouter();
  const code = params.get("code");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("すべて");
  const [onlyAlert, setOnlyAlert] = useState(false);
  const [sort, setSort] = useState<{ k: SortKey; asc: boolean }>({ k: "code", asc: true });
  const selected = products.find((p) => p.code === code) || null;

  const cats = ["すべて", ...Array.from(new Set(products.map((p) => p.category)))];
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const val = (p: Product) =>
      sort.k === "code" ? p.code : sort.k === "stock" ? p.stock : sort.k === "cost" ? lastCost(p) : sort.k === "price" ? lastPrice(p) : margin(p);
    return products
      .filter((p) => cat === "すべて" || p.category === cat)
      .filter((p) => !onlyAlert || p.stock < p.reorder)
      .filter((p) => !s || [p.code, p.name, p.maker, ...p.purchases.map((x) => x.supplier), ...p.sales.map((x) => x.customer)].some((t) => t.toLowerCase().includes(s)))
      .sort((a, b) => {
        const x = val(a), y = val(b);
        const r = typeof x === "string" ? x.localeCompare(y as string) : (x as number) - (y as number);
        return sort.asc ? r : -r;
      });
  }, [q, cat, onlyAlert, sort]);

  const totalStockValue = products.reduce((s, p) => s + p.stock * lastCost(p), 0);
  const monthSales = products.flatMap((p) => p.sales).filter((s) => s.date.startsWith("2026-11")).reduce((s, x) => s + x.qty * x.price, 0);
  const monthBuy = products.flatMap((p) => p.purchases).filter((s) => s.date.startsWith("2026-11")).reduce((s, x) => s + x.qty * x.cost, 0);

  const open = (p: Product | null) => router.replace(p ? `/portal/kikou?code=${encodeURIComponent(p.code)}` : "/portal/kikou", { scroll: false });

  const th = (k: SortKey, children: React.ReactNode, right?: boolean) => (
    <th key={k} className={`px-3 py-3 font-bold ${right ? "text-right" : "text-left"}`}>
      <button onClick={() => setSort({ k, asc: sort.k === k ? !sort.asc : true })} className="inline-flex items-center gap-1 hover:text-ink">
        {children}{sort.k === k && <span>{sort.asc ? "▲" : "▼"}</span>}
      </button>
    </th>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-muted">機工マスター</p>
          <h1 className="text-2xl font-black">商品・仕入・販売</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="#shiire" className="inline-flex items-center rounded-full border border-line bg-white px-4 py-2.5 text-sm font-bold hover:border-ai">仕入履歴</a>
          <a href="#hanbai" className="inline-flex items-center rounded-full border border-line bg-white px-4 py-2.5 text-sm font-bold hover:border-ai">販売履歴</a>
          <Link href="/inventory?shiire=1" className="inline-flex items-center gap-2 rounded-full bg-ai px-5 py-2.5 text-sm font-bold text-white hover:bg-ai-deep">
            <Icon name="plus" className="h-4 w-4" />新規仕入（入庫）
          </Link>
          <Link href="/inventory?hanbai=1" className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
            <Icon name="plus" className="h-4 w-4" />新規販売（出荷）
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="登録品目" value={`${products.length}`} unit="品目" />
        <Stat label="在庫評価額（最終仕入単価）" value={yen(totalStockValue)} />
        <Stat label="11月 仕入額" value={yen(monthBuy)} />
        <Stat label="11月 販売額" value={yen(monthSales)} />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
        <div className="relative min-w-64 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="品番・品名・メーカー・仕入先・得意先で検索"
            className="w-full rounded-lg border border-line bg-steel py-2 pl-9 pr-3 text-sm outline-none focus:border-ai focus:bg-white" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${cat === c ? "bg-ai text-white" : "bg-steel text-muted hover:bg-line"}`}>{c}</button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyAlert} onChange={(e) => setOnlyAlert(e.target.checked)} className="h-4 w-4 accent-kohaku" />
          発注点割れのみ
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="border-b border-line bg-steel/60 text-[11px] tracking-wider text-muted">
            <tr>
              {th("code", "品番 / 品名")}
              <th className="px-3 text-left font-bold">メーカー</th>
              {th("stock", "在庫", true)}
              {th("cost", "最終仕入単価", true)}
              {th("price", "最終売価", true)}
              {th("margin", "粗利率", true)}
              <th className="px-3 text-left font-bold">主な仕入先</th>
              <th className="px-3 text-left font-bold">主な得意先</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((p) => {
              const low = p.stock < p.reorder;
              const mg = margin(p);
              return (
                <tr key={p.code} onClick={() => open(p)} className={`cursor-pointer transition hover:bg-blue-50/60 ${selected?.code === p.code ? "bg-blue-50" : ""}`}>
                  <td className="px-3 py-3">
                    <p className="font-mono text-xs font-bold text-blue-700">{p.code}</p>
                    <p className="text-sm">{p.name}</p>
                  </td>
                  <td className="px-3"><span className="rounded bg-steel px-2 py-0.5 text-xs">{p.maker}</span></td>
                  <td className="px-3 text-right">
                    <span className={`font-num font-bold ${low ? "text-kohaku" : ""}`}>{p.stock}</span><span className="text-xs text-muted">{p.unit}</span>
                    {low && <p className="text-[10px] font-bold text-kohaku">発注点 {p.reorder}</p>}
                  </td>
                  <td className="px-3 text-right font-num">{yen(lastCost(p))}</td>
                  <td className="px-3 text-right font-num">{yen(lastPrice(p))}</td>
                  <td className="px-3 text-right">
                    <span className={`inline-block min-w-14 rounded-full px-2 py-0.5 text-center font-num text-xs font-bold ${mg >= 30 ? "bg-emerald-100 text-emerald-800" : mg >= 20 ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-900"}`}>{mg}%</span>
                  </td>
                  <td className="px-3 text-xs">{p.purchases[0]?.supplier}</td>
                  <td className="px-3 text-xs">{p.sales[0]?.customer}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={8} className="py-12 text-center text-muted">該当する商品はありません</td></tr>}
          </tbody>
        </table>
      </div>

      <ShiireHistory id="hanbai" kind="hanbai" />
      <ShiireHistory id="shiire" kind="shiire" />

      {selected && <Drawer p={selected} onClose={() => open(null)} />}
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <p className="text-xs font-bold text-muted">{label}</p>
      <p className="mt-2 font-num text-2xl font-bold">{value}<span className="ml-1 text-sm text-muted">{unit}</span></p>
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
