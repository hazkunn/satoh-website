"use client";

// 御請求書（締日単位）. [code] may be several 取引先コード joined by "," → one A4 page each.

import { Suspense, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { SELF, yen } from "@/lib/master/types";
import { useLedger, type PartyLedger } from "@/lib/kessai/useLedger";
import type { Period } from "@/lib/kessai/types";

export default function Page() {
  return <Suspense><Doc /></Suspense>;
}

const jpDate = (d?: string) => {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return d || "";
  const [y, m, day] = d.split("-").map(Number);
  return `${y}年${m}月${day}日`;
};

function Doc() {
  const { code } = useParams<{ code: string }>();
  const end = useSearchParams().get("end") || "";
  const keys = decodeURIComponent(code).split(",").filter(Boolean);
  const { loading, err, ledgers } = useLedger("uri");
  const docs = keys.map((k) => { const l = ledgers.find((x) => x.key === k); return { k, l, p: l?.periods.find((p) => p.end === end) }; });

  useEffect(() => {
    if (!loading) document.title = keys.length === 1 ? `請求書_${end}_${docs[0]?.l?.name || keys[0]}` : `請求書_${end}_${keys.length}件`;
  }, [loading, end, keys, docs]);

  if (err) return <p className="p-10 text-center text-sm text-kohaku">{err}</p>;
  if (loading) return <p className="p-10 text-center text-sm text-muted">読み込み中…</p>;

  return (
    <div className="min-h-screen bg-steel py-8 print:bg-white print:py-0">
      <style>{"@page{size:A4;margin:10mm}"}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center gap-3 print:hidden">
        <div className="mr-auto text-sm text-muted">
          <p>「PDFに保存」を選ぶとPDFになります（用紙 A4・{keys.length}枚）。</p>
          <p className="text-xs text-amber-700">振込先口座・適格請求書発行事業者登録番号は未設定のため印字していません（設定後に表示できます）。</p>
        </div>
        <button onClick={() => window.close()} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold">閉じる</button>
        <button onClick={() => window.print()} className="rounded-full bg-ai px-6 py-2 text-sm font-bold text-white hover:bg-ai-deep">印刷 / PDF保存</button>
      </div>
      {docs.map(({ k, l, p }) => (
        <div key={k} className="mx-auto mb-6 min-h-[297mm] max-w-[210mm] break-after-page bg-white px-[12mm] py-[12mm] text-[11px] leading-relaxed text-black shadow last:mb-0 last:break-after-auto print:mb-0 print:min-h-0 print:p-0 print:shadow-none">
          {l && p ? <Invoice l={l} p={p} /> : <p className="py-20 text-center text-sm">{k}：{end} 締の請求データがありません</p>}
        </div>
      ))}
    </div>
  );
}

function Invoice({ l, p }: { l: PartyLedger; p: Period }) {
  const t = l.party;
  const contact = t?.contacts.find((c) => c.main) || t?.contacts[0];
  type R = { d: string; no: string; name: string; qty?: number; unit?: string; price?: number; amt: number; pay?: boolean };
  const rows: R[] = [
    ...p.slips.flatMap((s) => s.lines.map((x, i) => ({ d: s.date, no: i ? "" : s.id, name: `${x.name}${x.model ? " " + x.model : ""}`, qty: x.qty, unit: x.unit || "個", price: x.price, amt: Math.round(x.price * x.qty) }))),
    ...p.pays.map((x) => ({ d: x.date, no: x.id, name: `御入金（${x.method}）${x.fee ? `　振込手数料等 ${yen(x.fee)} 含む` : ""}`, amt: -(x.amount + (x.fee || 0)), pay: true })),
  ].sort((a, b) => a.d.localeCompare(b.d));
  const min = 18;
  const pad = Math.max(0, min - rows.length);
  const no = `${p.end.replaceAll("-", "")}-${l.key.replace(/^~/, "")}`;

  return (
    <>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end">
        <div />
        <h1 className="border-b-4 border-double border-black px-6 pb-0.5 text-center text-[22px] font-bold tracking-[0.6em]">御請求書</h1>
        <div className="text-right font-num"><p>請求書No：{no}</p><p>締切日：{jpDate(p.end)}</p></div>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-6">
        <div>
          {t?.zip && <p className="font-num">{t.zip.startsWith("〒") ? t.zip : `〒${t.zip}`}</p>}
          {t?.address && <p>{t.address}</p>}
          <p className="mt-1 border-b border-black pb-0.5 text-[16px] font-bold">{l.name}　御中</p>
          {contact && <p className="mt-0.5">{contact.dept ? `${contact.dept}　` : ""}{contact.name}　様</p>}
          <p className="mt-0.5 text-[10px]">得意先コード：<span className="font-num">{l.key.startsWith("~") ? "—" : l.key}</span>　{l.closing}</p>
          <p className="mt-2">毎度格別のお引き立てを賜り、厚く御礼申し上げます。下記の通りご請求申し上げます。</p>
        </div>
        <div className="text-right">
          <p className="text-[15px] font-bold">{SELF.name}</p>
          <p className="text-[9px] tracking-wider">{SELF.en}</p>
          <p className="mt-1">{SELF.zip} {SELF.address}</p>
          <p>TEL {SELF.tel}　FAX {SELF.fax}</p>
          {t?.ourStaff && <p className="mt-1">担当：{t.ourStaff}</p>}
        </div>
      </div>

      <table className="mt-3 w-full border-collapse border border-black text-center text-[10px]">
        <thead className="bg-gray-100"><tr className="[&>th]:border [&>th]:border-black [&>th]:px-1 [&>th]:py-0.5 [&>th]:font-bold">
          <th>前回御請求額</th><th>御入金額</th><th>繰越金額</th><th>今回御買上額</th><th>消費税額</th><th className="bg-gray-200">今回御請求額</th>
        </tr></thead>
        <tbody><tr className="h-[30px] font-num text-[12px] [&>td]:border [&>td]:border-black [&>td]:px-1">
          <td>{yen(p.prev)}</td><td>{yen(p.paid)}</td><td>{yen(p.carry)}</td><td>{yen(p.sales)}</td><td>{yen(p.tax)}</td><td className="text-[14px] font-bold">{yen(p.total)}</td>
        </tr></tbody>
      </table>
      <p className="mt-1 text-right text-[11px]">お支払期日：<b>{jpDate(p.due)}</b></p>

      <table className="mt-2 w-full border-collapse border border-black text-[10px]">
        <thead className="bg-gray-100"><tr className="[&>th]:border [&>th]:border-black [&>th]:px-1 [&>th]:py-0.5 [&>th]:font-bold">
          <th className="w-14">日付</th><th className="w-28">伝票No</th><th>品名・品番</th><th className="w-10">数量</th><th className="w-8">単位</th><th className="w-20">単価</th><th className="w-24">金額</th>
        </tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={`h-[22px] [&>td]:border [&>td]:border-black [&>td]:px-1 ${r.pay ? "bg-gray-50" : ""}`}>
              <td className="text-center font-num">{r.d.slice(5).replace("-", "/")}</td><td className="font-num">{r.no}</td><td>{r.name}</td>
              <td className="text-right font-num">{r.qty ?? ""}</td><td className="text-center">{r.unit || ""}</td>
              <td className="text-right font-num">{r.price !== undefined ? yen(r.price) : ""}</td><td className="text-right font-num">{r.amt < 0 ? `△${yen(-r.amt)}` : yen(r.amt)}</td>
            </tr>
          ))}
          {Array.from({ length: pad }, (_, i) => <tr key={`e${i}`} className="h-[22px] [&>td]:border [&>td]:border-black">{Array.from({ length: 7 }, (_, j) => <td key={j} />)}</tr>)}
        </tbody>
        <tfoot>
          {[["10%対象　税抜合計", p.sales], ["消費税（10%）", p.tax], ["今回御買上合計（税込）", p.sales + p.tax]].map(([k, v]) => (
            <tr key={k as string} className="[&>td]:border [&>td]:border-black [&>td]:px-1 [&>td]:py-0.5">
              <td colSpan={6} className="text-right font-bold">{k}</td><td className="text-right font-num font-bold">{yen(v as number)}</td>
            </tr>
          ))}
        </tfoot>
      </table>
      <p className="mt-2 text-[9.5px]">※ 消費税は本請求書単位で計算しています（端数切捨て）。△はご入金分です。</p>
    </>
  );
}
