"use client";

// 納品書（控・受領書付き） for a 売上伝票, and 注文書 to a supplier (from a 仕入伝票, or from the
// direct-ship lines of a 売上伝票 for one supplier).

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { SELF, yen, type Torihiki } from "@/lib/master/types";
import { taxOf, type HanbaiRecord, type ShiireRecord } from "@/lib/shiire/types";

export default function Page() {
  return <Suspense><Doc /></Suspense>;
}

const jpDate = (d?: string) => {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return d || "";
  const [y, m, day] = d.split("-").map(Number);
  return `${y}年${m}月${day}日`;
};

type Row = { id?: string; model: string; name: string; maker: string; spec?: string; qty: number; unit?: string; price?: number; note?: string };

function Doc() {
  const { id } = useParams<{ id: string }>();
  const q = useSearchParams();
  const sCode = q.get("s") || "";
  const [rec, setRec] = useState<HanbaiRecord | ShiireRecord | null>(null);
  const [tori, setTori] = useState<Torihiki[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch(`/api/portal/denpyo?id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setRec(d.item); })
      .catch((e) => setErr(e.message));
    fetch("/api/portal/torihiki", { cache: "no-store" }).then((r) => r.json()).then((d) => setTori(d.items || [])).catch(() => {});
  }, [id]);

  const isSo = !!rec && "shipDate" in rec;
  const doc = isSo && q.get("doc") !== "hacchu" ? "nohin" : "hacchu";

  // 注文書 data: a PO as is, or one supplier's direct lines of an SO
  const so = isSo ? (rec as HanbaiRecord) : null;
  const po = rec && !isSo ? (rec as ShiireRecord) : null;
  const supCode = po ? po.supplierCode || "" : sCode;
  const supplier = tori.find((t) => t.code === supCode);
  const supName = po ? po.supplier : supplier?.name || so?.lines.find((l) => (l.supplierCode || l.supplierName) === sCode)?.supplierName || sCode;
  const orderRows: Row[] = po
    ? po.lines.map((l) => ({ ...l, price: l.unitCost }))
    : (so?.lines || []).filter((l) => !l.fromStock && (l.supplierCode || l.supplierName) === sCode).map((l) => ({ ...l, price: l.cost }));

  useEffect(() => {
    if (rec) document.title = doc === "nohin" ? `納品書_${rec.id}_${so?.customer}` : `注文書_${rec.id}_${supName}`;
  }, [rec, doc, so, supName]);

  if (err) return <p className="p-10 text-center text-sm text-kohaku">{err}</p>;
  if (!rec) return <p className="p-10 text-center text-sm text-muted">読み込み中…</p>;

  return (
    <div className="min-h-screen bg-steel py-8 print:bg-white print:py-0">
      <style>{"@page{size:A4;margin:10mm}"}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center gap-3 print:hidden">
        <p className="mr-auto text-sm text-muted">「PDFに保存」を選ぶとPDFになります（用紙 A4）。{rec.status === "取消" && <b className="ml-2 text-kohaku">この伝票は取消済みです</b>}</p>
        <button onClick={() => window.close()} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold">閉じる</button>
        <button onClick={() => window.print()} className="rounded-full bg-ai px-6 py-2 text-sm font-bold text-white hover:bg-ai-deep">印刷 / PDF保存</button>
      </div>
      <div className="relative mx-auto min-h-[297mm] max-w-[210mm] bg-white px-[12mm] py-[12mm] text-[11px] leading-relaxed text-black shadow print:min-h-0 print:p-0 print:shadow-none">
        {rec.status === "取消" && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[90px] font-black text-red-500/25 -rotate-12">取消</p>}
        {doc === "nohin" && so ? (
          <>
            <Nohin so={so} customer={tori.find((t) => t.code === so.customerCode)} title="納品書" />
            <div className="my-5 border-t border-dashed border-gray-500 print:my-4" />
            <Nohin so={so} customer={tori.find((t) => t.code === so.customerCode)} title="受領書" />
          </>
        ) : (
          <Order id={rec.id} date={po ? po.deliveredOn : so!.shipDate} op={rec.operatorName} supName={supName} supplier={supplier} rows={orderRows}
            deliverTo={so ? `${so.deliveryTo || so.customer}（直送）` : undefined} note={po ? po.note : so?.orderNo ? `得意先注番 ${so.orderNo}` : undefined} />
        )}
      </div>
    </div>
  );
}

function SelfBlock({ op }: { op: string }) {
  return (
    <div className="text-right">
      <p className="text-[15px] font-bold">{SELF.name}</p>
      <p className="text-[9px] tracking-wider">{SELF.en}</p>
      <p className="mt-1">{SELF.zip} {SELF.address}</p>
      <p>TEL {SELF.tel}　FAX {SELF.fax}</p>
      <p className="mt-1">担当：{op}</p>
    </div>
  );
}

function Lines({ rows, min, priced = true }: { rows: Row[]; min: number; priced?: boolean }) {
  const all = [...rows, ...Array(Math.max(0, min - rows.length)).fill(null)] as (Row | null)[];
  return (
    <tbody>
      {all.map((l, i) => (
        <tr key={l?.id || `e${i}`} className="h-[24px] [&>td]:border [&>td]:border-black [&>td]:px-1">
          <td className="text-center font-num">{l ? i + 1 : ""}</td>
          <td>{l && <><span>{l.name}</span>{l.model && <span className="ml-1 font-num">{l.model}</span>}{l.spec && <span className="block text-[9px] text-gray-700">{l.spec}</span>}</>}</td>
          <td>{l?.maker}</td>
          <td className="text-right font-num">{l?.qty}</td>
          <td className="text-center">{l?.unit || (l ? "個" : "")}</td>
          {priced && <><td className="text-right font-num">{l?.price !== undefined && l ? yen(l.price) : ""}</td>
            <td className="text-right font-num">{l?.price !== undefined && l ? yen(l.price * l.qty) : ""}</td></>}
          <td className="text-[9px]">{l?.note}</td>
        </tr>
      ))}
    </tbody>
  );
}

function Nohin({ so, customer, title }: { so: HanbaiRecord; customer?: Torihiki; title: "納品書" | "受領書" }) {
  const sub = so.lines.reduce((s, l) => s + Math.round(l.unitPrice * l.qty), 0);
  const tax = taxOf(sub);
  const dept = customer?.contacts.find((c) => c.name === so.customerContact)?.dept;
  const rows: Row[] = so.lines.map((l) => ({ ...l, price: l.unitPrice }));
  return (
    <section>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end">
        <div />
        <h1 className="border-b-4 border-double border-black px-6 pb-0.5 text-center text-[20px] font-bold tracking-[0.6em]">{title}</h1>
        <div className="text-right font-num"><p>伝票No：{so.id}</p><p>納品日：{jpDate(so.shipDate)}</p></div>
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] gap-6">
        <div>
          <p className="border-b border-black pb-0.5 text-[15px] font-bold">{so.customer}　御中</p>
          {so.customerContact && <p className="mt-0.5">{dept ? `${dept}　` : ""}{so.customerContact}　様</p>}
          <p className="mt-1 text-[10px]">
            {so.deliveryTo && <>納入先：{so.deliveryTo}　</>}{so.orderNo && <>貴社注番：<span className="font-num">{so.orderNo}</span></>}
          </p>
          <p className="mt-1">{title === "納品書" ? "下記の通り納品いたします。" : "下記の通り受領いたしました。"}</p>
        </div>
        {title === "納品書" ? <SelfBlock op={so.operatorName} /> : (
          <div className="flex gap-0 self-end text-center text-[9px]">
            {["受領日", "受領印"].map((k) => <div key={k} className="w-[24mm] border border-black"><p className="border-b border-black">{k}</p><div className="h-[14mm]" /></div>)}
          </div>
        )}
      </div>
      <table className="mt-2 w-full border-collapse border border-black text-[10px]">
        <thead className="bg-gray-100">
          <tr className="[&>th]:border [&>th]:border-black [&>th]:px-1 [&>th]:py-0.5 [&>th]:font-bold">
            <th className="w-6">No</th><th>品名・品番</th><th className="w-24">メーカー</th><th className="w-10">数量</th><th className="w-8">単位</th>
            <th className="w-20">単価</th><th className="w-24">金額</th><th className="w-20">備考</th>
          </tr>
        </thead>
        <Lines rows={rows} min={8} />
        <tfoot>
          {[["小計", sub], ["消費税（10%）", tax], ["合計", sub + tax]].map(([k, v]) => (
            <tr key={k as string} className="[&>td]:border [&>td]:border-black [&>td]:px-1 [&>td]:py-0.5">
              <td colSpan={6} className="text-right font-bold">{k}</td><td className="text-right font-num font-bold">{yen(v as number)}</td><td />
            </tr>
          ))}
        </tfoot>
      </table>
      {so.note && title === "納品書" && <p className="mt-1 text-[10px]">備考：{so.note}</p>}
    </section>
  );
}

function Order({ id, date, op, supName, supplier, rows, deliverTo, note }: { id: string; date: string; op: string; supName: string; supplier?: Torihiki; rows: Row[]; deliverTo?: string; note?: string }) {
  const sub = rows.reduce((s, l) => s + Math.round((l.price ?? 0) * l.qty), 0);
  const c = supplier?.contacts.find((x) => x.main) || supplier?.contacts[0];
  return (
    <>
      <h1 className="border-b-4 border-double border-black pb-1 text-center text-[22px] font-bold tracking-[0.8em]">注文書</h1>
      <div className="mt-2 text-right font-num"><p>注文番号：{id}</p><p>注文日：{jpDate(date)}</p></div>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-6">
        <div>
          <p className="border-b border-black pb-1 text-[16px] font-bold">{supName}　御中</p>
          {c && <p className="mt-1 text-[12px]">{c.dept ? `${c.dept}　` : ""}{c.name}　様</p>}
          {supplier?.fax && <p className="mt-1 font-num">FAX {supplier.fax}</p>}
          <p className="mt-3">下記の通り注文いたします。よろしくお願い申し上げます。</p>
          <table className="mt-2 w-full border-collapse">
            <tbody>
              {[["納入先", deliverTo || `弊社（${SELF.zip} ${SELF.address}）`], ["希望納期", "至急（納期をご回答ください）"], ["備考", note]].map(([k, v]) => (
                <tr key={k} className="border-b border-gray-400"><th className="w-20 py-1 text-left font-normal">{k}</th><td className="py-1">{v || "—"}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex items-end justify-between border-2 border-black px-3 py-2">
            <span className="text-[12px] font-bold">注文金額（税抜）</span>
            <span className="font-num text-[20px] font-bold">{yen(sub)}</span>
          </div>
        </div>
        <SelfBlock op={op} />
      </div>
      <table className="mt-5 w-full border-collapse border border-black text-[10.5px]">
        <thead className="bg-gray-100">
          <tr className="[&>th]:border [&>th]:border-black [&>th]:px-1 [&>th]:py-1 [&>th]:font-bold">
            <th className="w-6">No</th><th>品名・品番</th><th className="w-24">メーカー</th><th className="w-10">数量</th><th className="w-8">単位</th>
            <th className="w-20">単価</th><th className="w-24">金額</th><th className="w-20">備考</th>
          </tr>
        </thead>
        <Lines rows={rows} min={12} />
      </table>
      <p className="mt-3 text-[10px]">※ 納期回答・注文請書は FAX（{SELF.fax}）またはメールにてご返信ください。</p>
    </>
  );
}
