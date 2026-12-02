"use client";

// 伝票照会: one 売上伝票 / 仕入伝票 with its links (見積, 同時仕入), print, 伝票複写 and 取消.

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { yen } from "@/lib/master/types";
import { taxOf, type HanbaiRecord, type ShiireRecord } from "@/lib/shiire/types";

export default function Page() {
  return <Suspense><View /></Suspense>;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d as T;
}

type Rec = HanbaiRecord | ShiireRecord;

function View() {
  const { id } = useParams<{ id: string }>();
  const saved = useSearchParams().get("saved");
  const [rec, setRec] = useState<Rec | null>(null);
  const [linked, setLinked] = useState<ShiireRecord[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api<{ item: Rec }>(`/api/portal/denpyo?id=${encodeURIComponent(id)}`).then(async (d) => {
      setRec(d.item);
      const ids = "linkedPo" in d.item ? d.item.linkedPo || [] : [];
      setLinked(await Promise.all(ids.map((p) => api<{ item: ShiireRecord }>(`/api/portal/denpyo?id=${p}`).then((x) => x.item))));
    }).catch((e) => setErr(e.message));
  }, [id, tick]);

  if (err && !rec) return <p className="py-20 text-center text-sm text-kohaku">{err}</p>;
  if (!rec) return <p className="py-20 text-center text-sm text-muted">読み込み中…</p>;

  const so = "shipDate" in rec ? rec : null;
  const po = so ? null : (rec as ShiireRecord);
  const dead = rec.status === "取消";
  const lines = so ? so.lines.map((l) => ({ ...l, price: l.unitPrice })) : po!.lines.map((l) => ({ ...l, price: l.unitCost, cost: undefined as number | undefined }));
  const sub = lines.reduce((s, l) => s + Math.round(l.price * l.qty), 0);
  const cost = lines.reduce((s, l) => s + Math.round((l.cost ?? 0) * l.qty), 0);
  const hasCost = so ? so.lines.every((l) => l.cost !== undefined) : false;
  const rate = sub ? Math.round(((sub - cost) / sub) * 1000) / 10 : 0;
  const suppliers = so ? [...new Map(so.lines.filter((l) => !l.fromStock && (l.supplierCode || l.supplierName)).map((l) => [l.supplierCode || l.supplierName!, l.supplierName || l.supplierCode!])).entries()] : [];

  const cancel = async () => {
    const extra = linked.filter((p) => p.status !== "取消").map((p) => p.id);
    if (!confirm(`${rec.id} を取消しますか？${extra.length ? `\n同時仕入 ${extra.join("、")} も取消されます。` : ""}\n在庫の動きは元に戻ります。`)) return;
    setBusy(true); setErr("");
    try { await api(`/api/portal/denpyo?id=${encodeURIComponent(rec.id)}`, { method: "DELETE" }); setTick((t) => t + 1); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  const btn = "inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-bold hover:border-ai";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {saved && !dead && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <Icon name="check" className="mr-1 inline h-4 w-4" />登録しました。{linked.length > 0 && <>同時仕入 {linked.map((p) => p.id).join("、")} も作成しました。</>}
        </p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <Link href={so ? "/portal/kikou" : "/portal/kikou?tab=shiire"} className="text-xs font-bold text-muted hover:text-ink">← 売上・仕入</Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-black">
            {so ? "売上伝票" : "仕入伝票"}<span className={`font-num ${dead ? "line-through text-muted" : ""}`}>{rec.id}</span>
            {dead && <span className="rounded bg-red-50 px-2 py-0.5 text-sm font-bold text-kohaku">取消</span>}
          </h1>
          {dead && <p className="mt-1 text-xs text-muted">{rec.cancelledBy} が {rec.cancelledAt?.slice(0, 16).replace("T", " ")} に取消</p>}
        </div>
        {so && <a href={`/portal/print/denpyo/${rec.id}?doc=nohin`} target="_blank" className={btn}><Icon name="print" className="h-4 w-4" />納品書・受領書</a>}
        {po && <a href={`/portal/print/denpyo/${rec.id}`} target="_blank" className={btn}><Icon name="print" className="h-4 w-4" />注文書</a>}
        <Link href={`/portal/denpyo/new?copy=${rec.id}`} className={btn}><Icon name="copy" className="h-4 w-4" />伝票複写</Link>
        {!dead && <button onClick={cancel} disabled={busy} className={`${btn} text-kohaku hover:border-kohaku`}><Icon name="trash" className="h-4 w-4" />取消</button>}
      </div>
      {err && <p className="text-sm text-kohaku">{err}</p>}

      <section className="grid gap-x-6 gap-y-3 rounded-2xl border border-line bg-white p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Field k={so ? "得意先" : "仕入先"} v={so ? so.customer : po!.supplier} code={so ? so.customerCode : po!.supplierCode} />
        {so && <Field k="得意先担当" v={so.customerContact} />}
        <Field k={so ? "売上日" : "仕入日"} v={so ? so.shipDate : po!.deliveredOn} num />
        <Field k="入力者" v={rec.operatorName} />
        {so && <Field k="納入先" v={so.deliveryTo || "（得意先と同じ）"} />}
        <Field k={so ? "得意先注番" : "納品書番号"} v={so ? so.orderNo : po!.slipNo} num />
        {so?.mitsumoriId && <div><p className="text-xs font-bold text-muted">見積No</p><Link href={`/portal/mitsumori/${so.mitsumoriId}`} className="font-num text-ai hover:underline">{so.mitsumoriId}</Link></div>}
        {po?.linkedSo && <div><p className="text-xs font-bold text-muted">売上伝票</p><Link href={`/portal/denpyo/${po.linkedSo}`} className="font-num text-ai hover:underline">{po.linkedSo}</Link></div>}
        <Field k="備考" v={rec.note} wide />
      </section>

      <section className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-steel/60 text-left text-[11px] text-muted">
            <tr className="[&>th]:px-3 [&>th]:py-2">
              <th className="w-8">#</th><th>品番 / メーカー</th><th>品名 / 規格</th><th className="text-right">数量</th>
              <th className="text-right">{so ? "売単価" : "仕入単価"}</th><th className="text-right">金額</th>
              {so && <><th className="text-right">原価</th><th>仕入先</th></>}<th>在庫</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.id || i} className="border-t border-line align-top [&>td]:px-3 [&>td]:py-2">
                <td className="font-num text-muted">{i + 1}</td>
                <td>{l.slug ? <Link href={`/inventory/${l.slug}`} className="font-num font-bold text-ai hover:underline">{l.model}</Link> : <span className="font-num font-bold">{l.model || "—"}</span>}<p className="text-xs text-muted">{l.maker}</p></td>
                <td>{l.name}{l.spec && <p className="text-xs text-muted">{l.spec}</p>}</td>
                <td className="text-right font-num">{l.qty}{l.unit || "個"}</td>
                <td className="text-right font-num">{yen(l.price)}</td>
                <td className="text-right font-num font-bold">{yen(l.price * l.qty)}</td>
                {so && <><td className="text-right font-num text-muted">{l.cost !== undefined ? yen(l.cost) : "—"}</td><td className="text-xs">{l.fromStock ? "自社在庫" : l.supplierName || "—"}</td></>}
                <td className="font-num text-xs">{l.before !== undefined ? <>{l.before} → <b>{l.after}</b></> : <span className="text-muted">{so ? "直送・取寄" : "在庫外"}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap justify-end gap-x-8 gap-y-1 border-t border-line px-5 py-3 text-sm">
          {so && hasCost && <><span>原価金額 <b className="font-num">{yen(cost)}</b></span><span>粗利 <b className="font-num">{yen(sub - cost)}（{rate}%）</b></span></>}
          <span>{so ? "売上金額" : "仕入金額"} <b className="font-num">{yen(sub)}</b></span>
          <span>消費税 <b className="font-num">{yen(taxOf(sub))}</b></span>
          <span className="text-base">税込 <b className="font-num">{yen(sub + taxOf(sub))}</b></span>
        </div>
      </section>

      {so && (suppliers.length > 0 || linked.length > 0) && (
        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-bold">直送・取寄の仕入</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {suppliers.map(([key, name]) => {
              const p = linked.find((x) => (x.supplierCode || x.supplier) === key);
              return (
                <div key={key} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 text-sm">
                  <span className="mr-auto font-bold">{name}</span>
                  {p ? <Link href={`/portal/denpyo/${p.id}`} className={`font-num text-xs ${p.status === "取消" ? "text-muted line-through" : "text-ai hover:underline"}`}>仕入 {p.id}</Link> : <span className="text-xs text-muted">仕入伝票なし</span>}
                  <a href={`/portal/print/denpyo/${so.id}?doc=hacchu&s=${encodeURIComponent(key)}`} target="_blank" className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs font-bold hover:border-ai"><Icon name="print" className="h-3.5 w-3.5" />注文書</a>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function Field({ k, v, code, num, wide }: { k: string; v?: string; code?: string; num?: boolean; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <p className="text-xs font-bold text-muted">{k}</p>
      <p className={num ? "font-num" : ""}>{code && <span className="mr-1 font-num text-xs text-muted">{code}</span>}{v || "—"}</p>
    </div>
  );
}
