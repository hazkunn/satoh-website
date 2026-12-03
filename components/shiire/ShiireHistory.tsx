"use client";

// 仕入履歴 / 販売履歴 recorded from the homepage carts (R2 portal/shiire.json, portal/hanbai.json).

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/portal/ui";
import { isOrder, lineKey, nyukaOf, poBookings, receivedOf, yen, type HanbaiRecord, type NyukaStatus, type ShiireRecord } from "@/lib/shiire/types";

type Row = { id: string; createdAt: string; date: string; party: string; ref?: string; note?: string; operatorName: string; total: number;
  status?: string; link?: string; cost?: number;
  nyuka?: NyukaStatus; order?: boolean; got?: number[]; books?: { date: string; amount: number }[];
  lines: { slug: string; model: string; name: string; maker: string; qty: number; unit?: string; price: number; cost?: number; supplierName?: string; fromStock?: boolean; before?: number; after?: number }[] };

const KIND = {
  shiire: { api: "/api/portal/shiire", title: "在庫注文・仕入", lead: "在庫注文は入荷待ちのまま在庫に入りません。納品書が届いたら「仕入登録」で在庫に入ります。", date: "仕入日", party: "仕入先", ref: "納品書番号", amount: "仕入金額", search: "伝票・仕入先・型番で検索", newHref: "/portal/denpyo/new?kind=shiire", cartHref: "/inventory?shiire=1", newLabel: "仕入入力", btn: "bg-ai hover:bg-ai-deep", up: "text-emerald-700", none: "まだ在庫注文・仕入伝票はありません。" },
  hanbai: { api: "/api/portal/hanbai", title: "売上伝票（出荷）", lead: "売上入力・売上カートの売上伝票です。", date: "出荷日", party: "得意先", ref: "注文番号", amount: "売上金額", search: "伝票・得意先・型番で検索", newHref: "/portal/denpyo/new?kind=uriage", cartHref: "/inventory?hanbai=1", newLabel: "売上入力", btn: "bg-emerald-700 hover:bg-emerald-800", up: "text-amber-700", none: "まだ売上伝票はありません。「売上入力」から登録できます。" },
} as const;

function toRow(kind: keyof typeof KIND, r: ShiireRecord | HanbaiRecord): Row {
  if (kind === "shiire") {
    const s = r as ShiireRecord;
    const order = isOrder(s), books = poBookings(s);
    return { ...s, date: order ? books.at(-1)?.date || s.deliveredOn : s.deliveredOn, party: s.supplier, ref: s.slipNo, link: s.linkedSo,
      nyuka: s.linkedSo ? undefined : nyukaOf(s), order, got: order ? receivedOf(s) : undefined, books,
      lines: s.lines.map((l) => ({ ...l, price: l.unitCost })) };
  }
  const h = r as HanbaiRecord;
  const costed = h.lines.every((l) => l.cost !== undefined);
  const cost = costed ? h.lines.reduce((t, l) => t + Math.round((l.cost ?? 0) * l.qty), 0) : undefined;
  return { ...h, date: h.shipDate, party: h.customer, ref: h.orderNo, link: h.mitsumoriId, cost, lines: h.lines.map((l) => ({ ...l, price: l.unitPrice })) };
}

export default function ShiireHistory({ id, kind = "shiire" }: { id?: string; kind?: keyof typeof KIND }) {
  const k = KIND[kind];
  const [records, setRecords] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [showDead, setShowDead] = useState(false);
  const [waitOnly, setWaitOnly] = useState(false);

  useEffect(() => {
    fetch(k.api, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => setRecords((d.records || []).map((r: ShiireRecord | HanbaiRecord) => toRow(kind, r))))
      .catch((e) => { setError(e.message); setRecords([]); });
  }, [k.api, kind]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!records) return [];
    const live = (showDead ? records : records.filter((r) => r.status !== "取消")).filter((r) => !waitOnly || (r.status !== "取消" && r.nyuka && r.nyuka !== "入荷済"));
    if (!s) return live;
    return live.filter((r) =>
      [r.id, r.party, r.operatorName, r.ref || "", r.note || "", ...r.lines.flatMap((l) => [l.model, l.name, l.maker])]
        .some((t) => t.toLowerCase().includes(s)),
    );
  }, [records, q, showDead, waitOnly]);

  const [month] = useState(() => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7));
  const monthRecs = (records || []).filter((r) => r.status !== "取消" && r.date.startsWith(month));
  // 仕入 counts when the goods arrive (each 仕入登録 on its own date), not when ordered
  const monthTotal = kind === "shiire"
    ? (records || []).filter((r) => r.status !== "取消").flatMap((r) => r.books || []).filter((b) => b.date.startsWith(month)).reduce((s, b) => s + b.amount, 0)
    : monthRecs.reduce((s, r) => s + r.total, 0);
  const waiting = (records || []).filter((r) => r.status !== "取消" && r.nyuka && r.nyuka !== "入荷済").length;
  const monthCost = monthRecs.filter((r) => r.cost !== undefined);
  const gross = monthCost.reduce((s, r) => s + r.total - r.cost!, 0), grossBase = monthCost.reduce((s, r) => s + r.total, 0);
  const deadCount = (records || []).filter((r) => r.status === "取消").length;

  return (
    <section id={id} className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <div className="mr-auto">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="cart" className="h-4 w-4 text-ai" />{k.title}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {k.lead}
            {records && <> 今月 <b className="font-num text-ink">{yen(monthTotal)}</b>{kind === "hanbai" && grossBase > 0 && <>（原価入力済み分の粗利 <b className="font-num text-ink">{yen(gross)}</b>・{Math.round((gross / grossBase) * 1000) / 10}%）</>}・全 <b className="font-num text-ink">{records.length - deadCount}</b> 件</>}
            {kind === "shiire" && waiting > 0 && <button onClick={() => setWaitOnly(!waitOnly)} className={`ml-2 rounded-full px-2 py-0.5 font-bold ${waitOnly ? "bg-amber-500 text-white" : "bg-amber-50 text-amber-700 hover:bg-amber-100"}`}>入荷待ち {waiting} 件{waitOnly ? "（表示中）" : ""}</button>}
            {deadCount > 0 && <label className="ml-2 inline-flex items-center gap-1"><input type="checkbox" checked={showDead} onChange={(e) => setShowDead(e.target.checked)} className="accent-ai" />取消 {deadCount} 件も表示</label>}
          </p>
        </div>
        <div className="relative w-64">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={k.search}
            className="w-full rounded-lg border border-line bg-steel py-2 pl-9 pr-3 text-sm outline-none focus:border-ai focus:bg-white" />
        </div>
        <Link href={k.cartHref} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold hover:border-ai" title="商品ページのカートから登録">{kind === "shiire" ? "在庫注文（カート）" : "受注（カート）"}</Link>
        <Link href={k.newHref} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white ${k.btn}`}>
          <Icon name="plus" className="h-4 w-4" />{k.newLabel}
        </Link>
      </div>

      {records === null ? (
        <p className="px-5 py-10 text-center text-sm text-muted">読み込み中…</p>
      ) : error ? (
        <p className="px-5 py-10 text-center text-sm text-kohaku">履歴を取得できませんでした（{error}）</p>
      ) : shown.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-muted">
          {records.length === 0 ? k.none : "該当する記録はありません"}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-line bg-steel/60 text-left text-[11px] tracking-wider text-muted">
              <tr>
                <th className="w-8 px-3 py-2.5" />
                <th className="px-3 py-2.5 font-bold">伝票番号</th>
                <th className="px-3 py-2.5 font-bold">{k.date}</th>
                {kind === "shiire" && <th className="px-3 py-2.5 font-bold">入荷</th>}
                <th className="px-3 py-2.5 font-bold">{k.party}</th>
                <th className="px-3 py-2.5 font-bold">{k.ref}</th>
                <th className="px-3 py-2.5 font-bold">担当</th>
                <th className="px-3 py-2.5 text-right font-bold">品目</th>
                <th className="px-3 py-2.5 text-right font-bold">{k.amount}</th>
                {kind === "hanbai" && <th className="px-3 py-2.5 text-right font-bold">粗利率</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const isOpen = openId === r.id;
                return (
                  <Fragment key={r.id}>
                    <tr onClick={() => setOpenId(isOpen ? null : r.id)} className={`cursor-pointer border-b border-line hover:bg-steel/60 ${isOpen ? "bg-blue-50/50" : ""} ${r.status === "取消" ? "text-muted" : ""}`}>
                      <td className="px-3 py-3 text-muted"><span className={`inline-block transition-transform ${isOpen ? "rotate-90" : ""}`}>›</span></td>
                      <td className="px-3 py-3 font-num font-bold text-ai"><span className={r.status === "取消" ? "line-through" : ""}>{r.id}</span>{r.status === "取消" && <span className="ml-1 rounded bg-red-50 px-1 text-[10px] text-kohaku">取消</span>}</td>
                      <td className="px-3 py-3 font-num">{r.nyuka === "未入荷" ? <span className="text-muted" title="入荷予定日">予定 {r.date}</span> : r.date}</td>
                      {kind === "shiire" && <td className="px-3 py-3"><NyukaBadge r={r} /></td>}
                      <td className="px-3 py-3 font-bold">{r.party}</td>
                      <td className="px-3 py-3 text-muted">{r.ref || "—"}</td>
                      <td className="px-3 py-3">{r.operatorName}</td>
                      <td className="px-3 py-3 text-right font-num">{r.lines.length}</td>
                      <td className={`px-3 py-3 text-right font-num font-bold ${r.status === "取消" ? "line-through" : ""}`}>{yen(r.total)}</td>
                      {kind === "hanbai" && <td className="px-3 py-3 text-right font-num text-muted">{r.cost !== undefined && r.total ? `${Math.round(((r.total - r.cost) / r.total) * 1000) / 10}%` : "—"}</td>}
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-line bg-steel/40">
                        <td />
                        <td colSpan={8} className="px-3 py-3">
                          <table className="w-full text-xs">
                            <thead className="text-left text-muted">
                              <tr>
                                <th className="py-1 font-bold">型番</th><th className="py-1 font-bold">品名</th><th className="py-1 font-bold">メーカー</th>
                                <th className="py-1 text-right font-bold">数量</th><th className="py-1 text-right font-bold">単価</th><th className="py-1 text-right font-bold">金額</th>
                                {kind === "hanbai" && <th className="py-1 text-right font-bold">原価</th>}<th className="py-1 text-right font-bold">{r.order ? "入荷 / 注文" : "在庫（前→後）"}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {r.lines.map((l, i) => (
                                <tr key={`${lineKey(l.slug, l.model)}${i}`} className="border-t border-line/70">
                                  <td className="py-1.5">
                                    {!l.slug || l.slug === "manual" ? <span className="font-num font-bold">{l.model || "—"}</span> : <Link href={l.model ? `/inventory/${l.slug}/${encodeURIComponent(l.model)}` : `/inventory/${l.slug}`} target="_blank"
                                      className="inline-flex items-center gap-1 font-num font-bold text-ai hover:underline">
                                      {l.model || "—"}<Icon name="ext" className="h-3 w-3" />
                                    </Link>}
                                  </td>
                                  <td className="py-1.5">{l.name}</td>
                                  <td className="py-1.5 text-muted">{l.maker}</td>
                                  <td className="py-1.5 text-right font-num">{l.qty}{l.unit && l.unit !== "個" ? l.unit : ""}</td>
                                  <td className="py-1.5 text-right font-num">{yen(l.price)}</td>
                                  <td className="py-1.5 text-right font-num font-bold">{yen(l.qty * l.price)}</td>
                                  {kind === "hanbai" && <td className="py-1.5 text-right font-num text-muted">{l.cost !== undefined ? yen(l.cost) : "—"}</td>}
                                  <td className="py-1.5 text-right font-num">{r.order ? <span className={(r.got?.[i] || 0) >= l.qty ? "font-bold text-emerald-700" : "text-amber-700"}>{r.got?.[i] || 0} / {l.qty}</span> : l.before !== undefined ? <>{l.before} → <b className={k.up}>{l.after}</b></> : <span className="text-muted">{kind === "hanbai" ? `直送・取寄${l.supplierName ? `（${l.supplierName}）` : ""}` : "在庫外"}</span>}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                            <span className="mr-auto">登録 {new Date(r.createdAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}{r.note && <> ・ 備考：{r.note}</>}
                              {r.link && <> ・ <Link href={kind === "hanbai" ? `/portal/mitsumori/${r.link}` : `/portal/denpyo/${r.link}`} className="font-num text-ai hover:underline">{kind === "hanbai" ? "見積" : "売上"} {r.link}</Link></>}</span>
                            {r.status !== "取消" && r.order && r.nyuka !== "入荷済" && <Link href={`/portal/denpyo/${r.id}#nyuka`} className="rounded-full bg-amber-500 px-3 py-1 font-bold text-white hover:bg-amber-600">仕入登録（入荷）</Link>}
                            <Link href={`/portal/denpyo/${r.id}`} className="rounded-full border border-line bg-white px-3 py-1 font-bold text-ink hover:border-ai">伝票照会</Link>
                            <a href={`/portal/print/denpyo/${r.id}${kind === "hanbai" ? "?doc=nohin" : ""}`} target="_blank" className="rounded-full border border-line bg-white px-3 py-1 font-bold text-ink hover:border-ai">{kind === "hanbai" ? "納品書" : "注文書"}</a>
                            <Link href={`/portal/denpyo/new?copy=${r.id}`} className="rounded-full border border-line bg-white px-3 py-1 font-bold text-ink hover:border-ai">伝票複写</Link>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function NyukaBadge({ r }: { r: Row }) {
  if (r.status === "取消") return <span className="text-muted">—</span>;
  if (!r.nyuka) return <span className="rounded bg-steel px-1.5 py-0.5 text-[11px] font-bold text-muted">直送</span>;
  const c = r.nyuka === "入荷済" ? "bg-emerald-50 text-emerald-700" : r.nyuka === "一部入荷" ? "bg-sky-50 text-sky-700" : "bg-amber-50 text-amber-700";
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${c}`}>{r.nyuka}</span>;
}
