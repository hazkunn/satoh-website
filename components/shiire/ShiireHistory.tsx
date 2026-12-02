"use client";

// 仕入履歴 / 販売履歴 recorded from the homepage carts (R2 portal/shiire.json, portal/hanbai.json).

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/portal/ui";
import { lineKey, yen, type HanbaiRecord, type ShiireRecord } from "@/lib/shiire/types";

type Row = { id: string; createdAt: string; date: string; party: string; ref?: string; note?: string; operatorName: string; total: number;
  lines: { slug: string; model: string; name: string; maker: string; qty: number; price: number; before: number; after: number }[] };

const KIND = {
  shiire: { api: "/api/portal/shiire", title: "仕入履歴（入庫）", lead: "仕入カートから入庫した記録です（在庫が増えます）。", date: "納品日", party: "仕入先", ref: "納品書番号", amount: "仕入金額", search: "伝票・仕入先・型番で検索", newHref: "/inventory?shiire=1", newLabel: "新規仕入", btn: "bg-ai hover:bg-ai-deep", up: "text-emerald-700", none: "まだ入庫記録はありません。「新規仕入」から商品ページで仕入を登録できます。" },
  hanbai: { api: "/api/portal/hanbai", title: "販売履歴（受注・出荷）", lead: "販売カートから出荷した記録です（在庫が減ります）。", date: "出荷日", party: "得意先", ref: "注文番号", amount: "販売金額", search: "伝票・得意先・型番で検索", newHref: "/inventory?hanbai=1", newLabel: "新規販売", btn: "bg-emerald-700 hover:bg-emerald-800", up: "text-amber-700", none: "まだ出荷記録はありません。「新規販売」から商品ページで得意先の注文を登録できます。" },
} as const;

function toRow(kind: keyof typeof KIND, r: ShiireRecord | HanbaiRecord): Row {
  if (kind === "shiire") {
    const s = r as ShiireRecord;
    return { ...s, date: s.deliveredOn, party: s.supplier, ref: s.slipNo, lines: s.lines.map((l) => ({ ...l, price: l.unitCost })) };
  }
  const h = r as HanbaiRecord;
  return { ...h, date: h.shipDate, party: h.customer, ref: h.orderNo, lines: h.lines.map((l) => ({ ...l, price: l.unitPrice })) };
}

export default function ShiireHistory({ id, kind = "shiire" }: { id?: string; kind?: keyof typeof KIND }) {
  const k = KIND[kind];
  const [records, setRecords] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState("");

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
    if (!s) return records;
    return records.filter((r) =>
      [r.id, r.party, r.operatorName, r.ref || "", r.note || "", ...r.lines.flatMap((l) => [l.model, l.name, l.maker])]
        .some((t) => t.toLowerCase().includes(s)),
    );
  }, [records, q]);

  const [month] = useState(() => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7));
  const monthTotal = (records || []).filter((r) => r.date.startsWith(month)).reduce((s, r) => s + r.total, 0);

  return (
    <section id={id} className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <div className="mr-auto">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="cart" className="h-4 w-4 text-ai" />{k.title}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {k.lead}
            {records && <> 今月 <b className="font-num text-ink">{yen(monthTotal)}</b>・全 <b className="font-num text-ink">{records.length}</b> 件</>}
          </p>
        </div>
        <div className="relative w-64">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={k.search}
            className="w-full rounded-lg border border-line bg-steel py-2 pl-9 pr-3 text-sm outline-none focus:border-ai focus:bg-white" />
        </div>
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
                <th className="px-3 py-2.5 font-bold">{k.party}</th>
                <th className="px-3 py-2.5 font-bold">{k.ref}</th>
                <th className="px-3 py-2.5 font-bold">担当</th>
                <th className="px-3 py-2.5 text-right font-bold">品目</th>
                <th className="px-3 py-2.5 text-right font-bold">{k.amount}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const isOpen = openId === r.id;
                return (
                  <Fragment key={r.id}>
                    <tr onClick={() => setOpenId(isOpen ? null : r.id)} className={`cursor-pointer border-b border-line hover:bg-steel/60 ${isOpen ? "bg-blue-50/50" : ""}`}>
                      <td className="px-3 py-3 text-muted"><span className={`inline-block transition-transform ${isOpen ? "rotate-90" : ""}`}>›</span></td>
                      <td className="px-3 py-3 font-num font-bold text-ai">{r.id}</td>
                      <td className="px-3 py-3 font-num">{r.date}</td>
                      <td className="px-3 py-3 font-bold">{r.party}</td>
                      <td className="px-3 py-3 text-muted">{r.ref || "—"}</td>
                      <td className="px-3 py-3">{r.operatorName}</td>
                      <td className="px-3 py-3 text-right font-num">{r.lines.length}</td>
                      <td className="px-3 py-3 text-right font-num font-bold">{yen(r.total)}</td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-line bg-steel/40">
                        <td />
                        <td colSpan={7} className="px-3 py-3">
                          <table className="w-full text-xs">
                            <thead className="text-left text-muted">
                              <tr>
                                <th className="py-1 font-bold">型番</th><th className="py-1 font-bold">品名</th><th className="py-1 font-bold">メーカー</th>
                                <th className="py-1 text-right font-bold">数量</th><th className="py-1 text-right font-bold">単価</th><th className="py-1 text-right font-bold">金額</th>
                                <th className="py-1 text-right font-bold">在庫（前→後）</th>
                              </tr>
                            </thead>
                            <tbody>
                              {r.lines.map((l) => (
                                <tr key={lineKey(l.slug, l.model)} className="border-t border-line/70">
                                  <td className="py-1.5">
                                    <Link href={l.model ? `/inventory/${l.slug}/${encodeURIComponent(l.model)}` : `/inventory/${l.slug}`} target="_blank"
                                      className="inline-flex items-center gap-1 font-num font-bold text-ai hover:underline">
                                      {l.model || "—"}<Icon name="ext" className="h-3 w-3" />
                                    </Link>
                                  </td>
                                  <td className="py-1.5">{l.name}</td>
                                  <td className="py-1.5 text-muted">{l.maker}</td>
                                  <td className="py-1.5 text-right font-num">{l.qty}</td>
                                  <td className="py-1.5 text-right font-num">{yen(l.price)}</td>
                                  <td className="py-1.5 text-right font-num font-bold">{yen(l.qty * l.price)}</td>
                                  <td className="py-1.5 text-right font-num">{l.before} → <b className={k.up}>{l.after}</b></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <p className="mt-2 text-[11px] text-muted">
                            登録 {new Date(r.createdAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}{r.note && <> ・ 備考：{r.note}</>}
                          </p>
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
