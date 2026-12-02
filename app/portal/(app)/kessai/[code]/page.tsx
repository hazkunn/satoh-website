"use client";

// One party's 売掛 / 買掛 ledger: 締日ごとの請求, 入金・支払登録, 請求書印刷.

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { yen } from "@/lib/master/types";
import { METHODS, todayJst } from "@/lib/kessai/types";
import { jd, statusOf, useLedger, type Side } from "@/lib/kessai/useLedger";

export default function Page() {
  return <Suspense><Detail /></Suspense>;
}

function Detail() {
  const { code } = useParams<{ code: string }>();
  const key = decodeURIComponent(code);
  const side: Side = useSearchParams().get("side") === "kai" ? "kai" : "uri";
  const U = side === "uri";
  const PAY = U ? "入金" : "支払";
  const { loading, err, ledgers, reload } = useLedger(side);
  const l = ledgers.find((x) => x.key === key);
  const [open, setOpen] = useState<string | null>(null);
  const [f, setF] = useState({ date: todayJst(), amount: "", fee: "", method: "振込", note: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const periods = useMemo(() => [...(l?.periods || [])].reverse(), [l]);
  const toPay = useMemo(() => {
    if (!l?.last) return 0;
    const last = l.last;
    return Math.max(0, last.total - l.periods.filter((p) => p.end > last.end).reduce((t, p) => t + p.paid, 0));
  }, [l]);

  if (loading) return <p className="py-10 text-center text-sm text-muted">読み込み中…</p>;
  if (err) return <p className="py-10 text-center text-sm text-kohaku">{err}</p>;
  if (!l) return <p className="py-10 text-center text-sm text-muted">取引先が見つかりません（<Link href={`/portal/kessai?side=${side}`} className="text-ai underline">一覧へ</Link>）</p>;

  const st = statusOf(l, side);
  const submit = async () => {
    const amount = Number(f.amount.replaceAll(",", "")), fee = Number(f.fee.replaceAll(",", "") || 0);
    if (!(amount || fee)) { setMsg(`${PAY}額を入力してください`); return; }
    if (!confirm(`${l.name} の${PAY} ${yen(amount)}${fee ? `（手数料 ${yen(fee)}）` : ""} を ${f.date} 付で登録します。よろしいですか？`)) return;
    setBusy(true); setMsg("");
    const r = await fetch("/api/portal/kessai", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: PAY, partyCode: l.key, party: l.name, date: f.date, amount, fee: fee || undefined, method: f.method, note: f.note }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(d.error || "登録に失敗しました"); return; }
    setMsg(`${d.item.id} を登録しました`); setF({ ...f, amount: "", fee: "", note: "" }); reload();
  };
  const cancel = async (id: string) => {
    if (!confirm(`${id} を取消します。よろしいですか？`)) return;
    const r = await fetch(`/api/portal/kessai?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) alert(d.error || "取消に失敗しました"); else reload();
  };

  const th = "px-3 py-2 font-bold";
  const inp = "w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-ai";
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`/portal/kessai${U ? "" : "?side=kai"}`} className="text-xs font-bold text-muted hover:text-ai">← {U ? "売掛一覧" : "買掛一覧"}</Link>
          <h1 className="mt-1 text-2xl font-black">{l.name}</h1>
          <p className="text-sm text-muted"><span className="font-num">{l.key.startsWith("~") ? "未登録（取引先マスタに登録すると締日が設定できます）" : l.key}</span>　{l.closing}{l.party?.tel && <>　TEL <span className="font-num">{l.party.tel}</span></>}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${st.c}`}>{st.t}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["現在残高（税込）", yen(l.balance), ""], [`前回請求（${l.last ? jd(l.last.end) + "締" : "—"}）`, l.last ? yen(l.last.total) : "—", ""],
          [`${PAY}待ち（期日 ${l.last ? jd(l.last.due) : "—"}）`, yen(toPay), toPay ? "text-amber-700" : ""], ["うち期日超過", yen(l.overdue), l.overdue ? "text-red-700" : ""]].map(([k, v, c]) => (
          <div key={k} className="rounded-2xl border border-line bg-white p-4"><p className="text-xs font-bold text-muted">{k}</p><p className={`mt-1 font-num text-xl font-black ${c}`}>{v}</p></div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <p className="border-b border-line px-5 py-3 font-bold">締日別 {U ? "請求" : "支払"}（新しい順）</p>
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-steel/60 text-left text-[11px] text-muted">
              <tr><th className={th}>締日</th><th className={`${th} text-right`}>前回請求</th><th className={`${th} text-right`}>{PAY}</th><th className={`${th} text-right`}>繰越</th>
                <th className={`${th} text-right`}>{U ? "売上" : "仕入"}（税抜）</th><th className={`${th} text-right`}>消費税</th><th className={`${th} text-right`}>今回請求</th><th className={th}>期日</th><th className={th} /></tr>
            </thead>
            <tbody>
              {periods.length === 0 && <tr><td colSpan={9} className="px-3 py-8 text-center text-muted">取引はまだありません</td></tr>}
              {periods.map((p) => (
                <FragmentRow key={p.end} open={open === p.end} onToggle={() => setOpen(open === p.end ? null : p.end)} cells={
                  <>
                    <td className="px-3 py-2 font-num font-bold">{p.end.replaceAll("-", "/")}{p.open && <span className="ml-1 rounded bg-steel px-1.5 text-[10px] font-bold text-muted">締前</span>}</td>
                    <td className="px-3 py-2 text-right font-num">{yen(p.prev)}</td>
                    <td className="px-3 py-2 text-right font-num">{p.paid ? yen(p.paid) : "—"}</td>
                    <td className="px-3 py-2 text-right font-num">{yen(p.carry)}</td>
                    <td className="px-3 py-2 text-right font-num">{yen(p.sales)}</td>
                    <td className="px-3 py-2 text-right font-num">{yen(p.tax)}</td>
                    <td className="px-3 py-2 text-right font-num font-bold">{yen(p.total)}</td>
                    <td className="px-3 py-2 font-num text-xs">{jd(p.due)}</td>
                    <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                      {U && <a href={`/portal/print/seikyu/${encodeURIComponent(l.key)}?end=${p.end}`} target="_blank" className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] font-bold hover:border-ai">
                        <Icon name="print" className="h-3.5 w-3.5" />{p.open ? "仮請求書" : "請求書"}</a>}
                    </td>
                  </>
                } detail={
                  <div className="space-y-1 text-xs">
                    {p.slips.map((s) => (
                      <p key={s.id} className="flex gap-3"><span className="w-12 font-num text-muted">{jd(s.date)}</span>
                        <Link href={`/portal/denpyo/${s.id}`} className="w-36 font-num text-ai underline">{s.id}</Link>
                        <span className="flex-1 truncate">{s.lines.map((x) => `${x.name}${x.model ? " " + x.model : ""} ×${x.qty}`).join(" / ")}</span>
                        <span className="font-num font-bold">{yen(s.amount)}</span></p>
                    ))}
                    {p.pays.map((x) => (
                      <p key={x.id} className="flex gap-3 text-emerald-800"><span className="w-12 font-num">{jd(x.date)}</span><span className="w-36 font-num">{x.id}</span>
                        <span className="flex-1">{PAY}（{x.method}）{x.fee ? ` 手数料 ${yen(x.fee)}` : ""}{x.note ? ` ${x.note}` : ""}</span><span className="font-num font-bold">−{yen(x.amount + (x.fee || 0))}</span></p>
                    ))}
                    {!p.slips.length && !p.pays.length && <p className="text-muted">この期間の取引はありません</p>}
                  </div>
                } />
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-5">
          <div className="space-y-3 rounded-2xl border border-line bg-white p-5">
            <p className="flex items-center gap-2 font-bold"><Icon name="yen" className="h-4 w-4 text-ai" />{PAY}登録</p>
            <label className="block text-xs font-bold text-muted">{PAY}日<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={`${inp} mt-1 font-num`} /></label>
            <label className="block text-xs font-bold text-muted">{PAY}額
              <div className="mt-1 flex gap-2"><input inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={`${inp} text-right font-num`} placeholder="0" />
                {toPay > 0 && <button type="button" onClick={() => setF({ ...f, amount: String(toPay) })} className="shrink-0 rounded-lg border border-line px-2 text-[11px] font-bold hover:border-ai">請求額</button>}</div></label>
            <label className="block text-xs font-bold text-muted">振込手数料など（残高から差引）<input inputMode="numeric" value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value })} className={`${inp} mt-1 text-right font-num`} placeholder="0" /></label>
            <label className="block text-xs font-bold text-muted">方法
              <select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} className={`${inp} mt-1`}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
            <label className="block text-xs font-bold text-muted">備考<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className={`${inp} mt-1`} /></label>
            <button disabled={busy} onClick={submit} className="w-full rounded-full bg-ai py-2.5 text-sm font-bold text-white hover:bg-ai-deep disabled:opacity-50">{busy ? "登録中…" : `${PAY}を登録`}</button>
            {msg && <p className="text-xs font-bold text-ai">{msg}</p>}
          </div>

          <div className="rounded-2xl border border-line bg-white">
            <p className="border-b border-line px-5 py-3 font-bold">{PAY}履歴</p>
            <div className="divide-y divide-line text-sm">
              {l.payments.length === 0 && <p className="px-5 py-6 text-center text-xs text-muted">まだありません</p>}
              {[...l.payments].sort((a, b) => b.date.localeCompare(a.date)).map((x) => (
                <div key={x.id} className="flex items-center gap-2 px-5 py-2">
                  <div className="flex-1"><p className="font-num text-xs text-muted">{x.date} · {x.id}</p><p className="text-xs">{x.method}{x.note ? ` · ${x.note}` : ""} · {x.operatorName}</p></div>
                  <p className="font-num font-bold">{yen(x.amount)}{x.fee ? <span className="block text-right text-[10px] text-muted">+手数料 {yen(x.fee)}</span> : null}</p>
                  <button onClick={() => cancel(x.id)} title="取消" className="rounded p-1 text-muted hover:bg-red-50 hover:text-red-600"><Icon name="trash" className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FragmentRow({ open, onToggle, cells, detail }: { open: boolean; onToggle: () => void; cells: React.ReactNode; detail: React.ReactNode }) {
  return (
    <>
      <tr onClick={onToggle} className={`cursor-pointer border-t border-line hover:bg-steel/40 ${open ? "bg-steel/40" : ""}`}>{cells}</tr>
      {open && <tr className="bg-steel/20"><td colSpan={9} className="px-5 py-3">{detail}</td></tr>}
    </>
  );
}
