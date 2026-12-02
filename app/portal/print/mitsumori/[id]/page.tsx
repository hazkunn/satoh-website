"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { SELF, totals, yen, type Mitsumori, type Torihiki } from "@/lib/master/types";

export default function Page() {
  return <Suspense><Doc /></Suspense>;
}

const jpDate = (d?: string) => {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return d || "";
  const [y, m, day] = d.split("-").map(Number);
  return `${y}年${m}月${day}日`;
};

function Doc() {
  const { id } = useParams<{ id: string }>();
  const q = useSearchParams();
  const doc = q.get("doc") === "irai" ? "irai" : "sho";
  const sCode = q.get("s") || "";
  const [m, setM] = useState<Mitsumori | null>(null);
  const [tori, setTori] = useState<Torihiki[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch(`/api/portal/mitsumori?id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setM(d.item); })
      .catch((e) => setErr(e.message));
    fetch("/api/portal/torihiki", { cache: "no-store" }).then((r) => r.json()).then((d) => setTori(d.items || [])).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (m) document.title = `${doc === "irai" ? "見積依頼書" : "御見積書"}_${m.id}${doc === "irai" ? `_${tori.find((t) => t.code === sCode)?.name || sCode}` : `_${m.customerName}`}`;
  }, [m, doc, sCode, tori]);

  if (err) return <p className="p-10 text-center text-sm text-kohaku">{err}</p>;
  if (!m) return <p className="p-10 text-center text-sm text-muted">読み込み中…</p>;

  return (
    <div className="min-h-screen bg-steel py-8 print:bg-white print:py-0">
      <style>{"@page{size:A4;margin:12mm}"}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center gap-3 print:hidden">
        <p className="mr-auto text-sm text-muted">「PDFに保存」を選ぶとPDFになります（用紙 A4）。</p>
        <button onClick={() => window.close()} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold">閉じる</button>
        <button onClick={() => window.print()} className="rounded-full bg-ai px-6 py-2 text-sm font-bold text-white hover:bg-ai-deep">印刷 / PDF保存</button>
      </div>
      <div className="mx-auto min-h-[297mm] max-w-[210mm] bg-white px-[14mm] py-[14mm] text-[11px] leading-relaxed text-black shadow print:min-h-0 print:p-0 print:shadow-none">
        {doc === "sho" ? <Sho m={m} customer={tori.find((t) => t.code === m.customerCode)} /> : <Irai m={m} s={tori.find((t) => t.code === sCode)} code={sCode} />}
      </div>
    </div>
  );
}

function SelfBlock({ m }: { m: Mitsumori }) {
  return (
    <div className="text-right">
      <p className="text-[15px] font-bold">{SELF.name}</p>
      <p className="text-[9px] tracking-wider">{SELF.en}</p>
      <p className="mt-1">{SELF.zip} {SELF.address}</p>
      <p>TEL {SELF.tel}　FAX {SELF.fax}</p>
      <p className="mt-1">担当：{m.operatorName}</p>
    </div>
  );
}

function Sho({ m, customer }: { m: Mitsumori; customer?: Torihiki }) {
  const t = totals(m);
  const missing = m.lines.some((l) => !l.price);
  const rows = [...m.lines, ...Array(Math.max(0, 12 - m.lines.length)).fill(null)];
  return (
    <>
      <h1 className="border-b-4 border-double border-black pb-1 text-center text-[22px] font-bold tracking-[0.6em]">御見積書</h1>
      <div className="mt-2 text-right font-num">
        <p>見積番号：{m.id}</p>
        <p>見積日：{jpDate(m.date)}</p>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-6">
        <div>
          <p className="border-b border-black pb-1 text-[16px] font-bold">{m.customerName}　御中</p>
          {m.customerContact && <p className="mt-1 text-[12px]">{customer?.contacts.find((c) => c.name === m.customerContact)?.dept ? `${customer.contacts.find((c) => c.name === m.customerContact)!.dept}　` : ""}{m.customerContact}　様</p>}
          <p className="mt-3">下記の通り御見積申し上げます。</p>
          <table className="mt-2 w-full border-collapse">
            <tbody>
              {[["件名", m.subject], ["納期", m.delivery], ["受渡場所", m.place], ["支払条件", m.payment], ["有効期限", m.validUntil]].map(([k, v]) => (
                <tr key={k} className="border-b border-gray-400"><th className="w-20 py-1 text-left font-normal">{k}</th><td className="py-1">{v || "—"}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex items-end justify-between border-2 border-black px-3 py-2">
            <span className="text-[12px] font-bold">御見積金額</span>
            <span className="font-num text-[20px] font-bold">{yen(t.total)}<span className="ml-1 text-[10px] font-normal">（税込）</span></span>
          </div>
          {missing && <p className="mt-1 text-[10px]">※「別途」の品目は上記金額に含まれておりません。</p>}
        </div>
        <SelfBlock m={m} />
      </div>

      <table className="mt-5 w-full border-collapse border border-black text-[10.5px]">
        <thead className="bg-gray-100">
          <tr className="[&>th]:border [&>th]:border-black [&>th]:px-1 [&>th]:py-1 [&>th]:font-bold">
            <th className="w-6">No</th><th>品名・品番</th><th className="w-24">メーカー</th><th className="w-10">数量</th><th className="w-8">単位</th>
            <th className="w-20">単価</th><th className="w-24">金額</th><th className="w-20">納期</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l, i) => (
            <tr key={l?.id || `e${i}`} className="h-[26px] [&>td]:border [&>td]:border-black [&>td]:px-1">
              <td className="text-center font-num">{l ? i + 1 : ""}</td>
              <td>{l && <><span>{l.name}</span>{l.model && <span className="ml-1 font-num">{l.model}</span>}{l.spec && <span className="block text-[9px] text-gray-700">{l.spec}</span>}</>}</td>
              <td>{l?.maker}</td>
              <td className="text-right font-num">{l?.qty}</td>
              <td className="text-center">{l?.unit}</td>
              <td className="text-right font-num">{l ? (l.price ? yen(l.price) : "別途") : ""}</td>
              <td className="text-right font-num">{l ? (l.price ? yen(l.price * l.qty) : "別途") : ""}</td>
              <td className="text-[9.5px]">{l?.leadTime}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {[["小計", t.sub], [`消費税（${10}%）`, t.tax], ["合計", t.total]].map(([k, v]) => (
            <tr key={k as string} className="[&>td]:border [&>td]:border-black [&>td]:px-1 [&>td]:py-1">
              <td colSpan={6} className="text-right font-bold">{k}</td><td className="text-right font-num font-bold">{yen(v as number)}</td><td />
            </tr>
          ))}
        </tfoot>
      </table>

      <div className="mt-4 min-h-[22mm] border border-black p-2">
        <p className="font-bold">備考</p>
        <p className="whitespace-pre-wrap">{m.note}</p>
      </div>
    </>
  );
}

function Irai({ m, s, code }: { m: Mitsumori; s?: Torihiki; code: string }) {
  const lines = m.lines.filter((l) => l.irai && l.supplierCode === code);
  const c = s?.contacts.find((x) => x.main) || s?.contacts[0];
  const rows = [...lines, ...Array(Math.max(0, 10 - lines.length)).fill(null)];
  return (
    <>
      <h1 className="border-b-4 border-double border-black pb-1 text-center text-[22px] font-bold tracking-[0.5em]">御見積依頼書</h1>
      <div className="mt-2 text-right font-num">
        <p>依頼番号：{m.id}</p>
        <p>依頼日：{jpDate(m.date)}</p>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-6">
        <div>
          <p className="border-b border-black pb-1 text-[16px] font-bold">{s?.name || code}　御中</p>
          {c && <p className="mt-1 text-[12px]">{c.dept ? `${c.dept}　` : ""}{c.name}　様</p>}
          {s?.fax && <p className="mt-1 font-num">FAX {s.fax}</p>}
          <p className="mt-3">平素は格別のお引き立てを賜り、厚く御礼申し上げます。<br />下記品目につきまして、御見積をお願い申し上げます。</p>
          <div className="mt-3 inline-flex items-center gap-3 border-2 border-black px-3 py-1.5">
            <span className="font-bold">回答期限</span><span className="font-num text-[14px] font-bold">{m.replyBy ? jpDate(m.replyBy) : "至急"}</span>
          </div>
          {m.subject && <p className="mt-2">件名：{m.subject}</p>}
        </div>
        <SelfBlock m={m} />
      </div>

      <table className="mt-5 w-full border-collapse border border-black text-[10.5px]">
        <thead className="bg-gray-100">
          <tr className="[&>th]:border [&>th]:border-black [&>th]:px-1 [&>th]:py-1 [&>th]:font-bold">
            <th className="w-6">No</th><th className="w-24">メーカー</th><th>品名・品番・規格</th><th className="w-10">数量</th><th className="w-8">単位</th>
            <th className="w-24">御回答単価</th><th className="w-24">御回答納期</th><th className="w-20">備考</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l, i) => (
            <tr key={l?.id || `e${i}`} className="h-[30px] [&>td]:border [&>td]:border-black [&>td]:px-1">
              <td className="text-center font-num">{l ? i + 1 : ""}</td>
              <td>{l?.maker}</td>
              <td>{l && <><span>{l.name}</span>{l.model && <span className="ml-1 font-num">{l.model}</span>}{l.spec && <span className="block text-[9px] text-gray-700">{l.spec}</span>}</>}</td>
              <td className="text-right font-num">{l?.qty}</td>
              <td className="text-center">{l?.unit}</td>
              <td /><td /><td className="text-[9px]">{l?.note}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 min-h-[18mm] border border-black p-2">
        <p className="font-bold">備考</p>
        <p className="whitespace-pre-wrap">{m.note}</p>
      </div>
      <p className="mt-3 text-[10px]">※ 御回答は本書にご記入のうえ FAX（{SELF.fax}）またはメールにてご返信ください。代替品・在庫状況などもあわせてご教示いただけますと幸いです。</p>
    </>
  );
}
