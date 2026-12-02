"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { useMe } from "@/components/portal/me";
import ItemPicker, { type PickedItem } from "@/components/master/ItemPicker";
import {
  MITSUMORI_STATUSES, SELF, STATUS_STYLE, UNITS, isCustomer, isSupplier, rid, totals, yen,
  type Mitsumori, type MitsumoriLine, type Tanka, type Torihiki,
} from "@/lib/master/types";

export default function Page() {
  return <Suspense><Editor /></Suspense>;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d as T;
}

const openMail = (to: string, subject: string, body: string) => window.location.assign(`mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
const jstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const addDaysStr = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const n = (v: string) => (v === "" ? undefined : Math.max(0, Number(v)));

function Editor() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const me = useMe();
  const isNew = id === "new";

  const [m, setM] = useState<Partial<Mitsumori> | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tori, setTori] = useState<Torihiki[]>([]);
  const [tanka, setTanka] = useState<Tanka[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  useEffect(() => {
    api<{ items: Torihiki[] }>("/api/portal/torihiki").then((d) => {
      setTori(d.items);
      if (isNew) {
        const c = d.items.find((t) => t.code === params.get("customer"));
        const main = c?.contacts.find((x) => x.main) || c?.contacts[0];
        setM({ date: jstToday(), status: "作成中", subject: "", lines: [], customerCode: c?.code, customerName: c?.name || "",
          customerContact: main?.name, payment: c?.closing || "御社規定通り", validUntil: "御見積日より30日", place: "御社指定場所", replyBy: addDaysStr(jstToday(), 3) });
      }
    }).catch((e) => setMsg({ text: e.message }));
    if (!isNew) api<{ item: Mitsumori }>(`/api/portal/mitsumori?id=${encodeURIComponent(id)}`).then((d) => setM(d.item)).catch((e) => setMsg({ text: e.message }));
  }, [id, isNew, params]);

  // the customer's agreed prices, used when items are added
  const cc = m?.customerCode;
  useEffect(() => {
    if (!cc) return;
    api<{ items: Tanka[] }>(`/api/portal/tanka?customer=${cc}`).then((d) => setTanka(d.items)).catch(() => setTanka([]));
  }, [cc]);

  const customers = tori.filter(isCustomer);
  const suppliers = tori.filter(isSupplier);
  const customer = tori.find((t) => t.code === m?.customerCode);
  const priceOf = (model: string) => (cc ? tanka.find((t) => t.model === model)?.price || undefined : undefined);

  const patch = (p: Partial<Mitsumori>) => { setM((x) => ({ ...x!, ...p })); setDirty(true); };
  const patchLine = (lid: string, p: Partial<MitsumoriLine>) => patch({ lines: m!.lines!.map((l) => (l.id === lid ? { ...l, ...p } : l)) });

  const addItem = (it: PickedItem) => {
    const line: MitsumoriLine = { id: rid(), slug: it.slug, model: it.model, name: it.name, maker: it.maker, qty: 1, unit: "個", irai: false, price: priceOf(it.model) };
    patch({ lines: [...(m!.lines || []), line] });
  };

  const pickCustomer = (code: string) => {
    const c = tori.find((t) => t.code === code);
    const main = c?.contacts.find((x) => x.main) || c?.contacts[0];
    patch({ customerCode: c?.code, customerName: c?.name || "", customerContact: main?.name, ...(c?.closing ? { payment: c.closing } : {}) });
  };

  const save = async (): Promise<Mitsumori | null> => {
    setBusy(true); setMsg(null);
    try {
      const { item } = await api<{ item: Mitsumori }>("/api/portal/mitsumori", { method: "POST", body: JSON.stringify(m) });
      setM(item); setDirty(false);
      setMsg({ ok: true, text: `${item.id} を保存しました` });
      if (isNew) router.replace(`/portal/mitsumori/${item.id}`);
      return item;
    } catch (e) { setMsg({ text: (e as Error).message }); return null; } finally { setBusy(false); }
  };

  // Documents are rendered from saved data, so save first when there are changes.
  const openDoc = async (query: string) => {
    const w = window.open("about:blank", "_blank");
    const saved = dirty || isNew ? await save() : (m as Mitsumori);
    if (!saved || !w) { w?.close(); return; }
    w.location.href = `/portal/print/mitsumori/${saved.id}?${query}`;
  };

  // 受注: carry the quote (原価・仕入先 included) into a 売上伝票
  const toUriage = async () => {
    const saved = dirty || isNew ? await save() : (m as Mitsumori);
    if (saved) router.push(`/portal/denpyo/new?from=${saved.id}`);
  };

  const allLines = m?.lines;
  const t = useMemo(() => totals({ lines: allLines || [] }), [allLines]);

  // 見積依頼: group requested lines per supplier
  const iraiGroups = useMemo(() => {
    const g = new Map<string, MitsumoriLine[]>();
    for (const l of allLines || []) if (l.irai && l.supplierCode) g.set(l.supplierCode, [...(g.get(l.supplierCode) || []), l]);
    return [...g.entries()].map(([code, lines]) => ({ s: tori.find((x) => x.code === code), code, lines }));
  }, [allLines, tori]);
  const iraiNoSupplier = (m?.lines || []).filter((l) => l.irai && !l.supplierCode).length;

  const mailIrai = (s: Torihiki, lines: MitsumoriLine[]) => {
    const c = s.contacts.find((x) => x.main) || s.contacts[0];
    const to = c?.email || s.email || "";
    const subject = `【見積依頼】${m!.subject || "御見積"}（${SELF.name} ${m!.id || ""}）`;
    const body = [
      s.name, `${c ? c.name : "ご担当者"} 様`, "",
      "いつもお世話になっております。", `${SELF.name}の${me.name}です。`, "",
      "下記品目につきまして、お見積りをお願いいたします。", "単価・納期をご回答いただけますと幸いです。",
      m!.replyBy ? `回答期限：${m!.replyBy}` : "", "",
      ...lines.map((l, i) => `${i + 1}. ${[l.maker, l.model, l.name, l.spec].filter(Boolean).join(" / ")}　数量 ${l.qty}${l.unit}`),
      "", m!.note ? `備考：${m!.note}\n` : "",
      "お忙しいところ恐れ入りますが、何卒よろしくお願いいたします。", "", "――――――――――",
      SELF.name, me.name, `${SELF.zip} ${SELF.address}`, `TEL ${SELF.tel} / FAX ${SELF.fax}`,
    ].join("\n");
    openMail(to, subject, body);
  };

  const mailSho = () => {
    const c = customer?.contacts.find((x) => x.name === m!.customerContact) || customer?.contacts.find((x) => x.main);
    const to = c?.email || customer?.email || "";
    const subject = `御見積書送付の件（${m!.subject || "御見積"}／${m!.id}）`;
    const body = [
      m!.customerName, `${m!.customerContact || "ご担当者"} 様`, "",
      "いつもお世話になっております。", `${SELF.name}の${me.name}です。`, "",
      `${m!.subject || "ご依頼の件"}につきまして、御見積書を添付にてお送りいたします。`,
      `御見積金額：${yen(t.sub)}（税抜）`, "", "ご検討のほど、よろしくお願いいたします。", "", "――――――――――",
      SELF.name, me.name, `${SELF.zip} ${SELF.address}`, `TEL ${SELF.tel} / FAX ${SELF.fax}`,
    ].join("\n");
    openMail(to, subject, body);
  };

  const toTanka = async () => {
    const lines = (m?.lines || []).filter((l) => l.model && l.price);
    if (!m?.customerCode || !lines.length) return;
    if (!confirm(`${m.customerName} の得意先別単価に ${lines.length} 品目を登録（上書き）しますか？`)) return;
    setBusy(true);
    try {
      for (const l of lines) await api("/api/portal/tanka", { method: "POST", body: JSON.stringify({ customerCode: m.customerCode, slug: l.slug, model: l.model, name: l.name, maker: l.maker, price: l.price, unit: l.unit }) });
      setTanka((await api<{ items: Tanka[] }>(`/api/portal/tanka?customer=${m.customerCode}`)).items);
      setMsg({ ok: true, text: `${lines.length} 品目を得意先別単価に登録しました` });
    } catch (e) { setMsg({ text: (e as Error).message }); } finally { setBusy(false); }
  };

  const applyTanka = () => patch({ lines: m!.lines!.map((l) => ({ ...l, price: priceOf(l.model) ?? l.price })) });

  const remove = async () => {
    if (!m?.id || !confirm(`${m.id} を削除しますか？（元に戻せません）`)) return;
    await api(`/api/portal/mitsumori?id=${m.id}`, { method: "DELETE" }).catch(() => {});
    router.push("/portal/mitsumori");
  };

  if (!m) return <p className="py-20 text-center text-sm text-muted">{msg?.text || "読み込み中…"}</p>;
  const lines = m.lines || [];
  const tankaHits = lines.filter((l) => priceOf(l.model) !== undefined && priceOf(l.model) !== l.price).length;

  const inp = "w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-ai";
  const cell = "w-full rounded border border-line bg-white px-2 py-1 text-sm outline-none focus:border-ai";

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-28">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <Link href="/portal/mitsumori" className="text-xs font-bold text-muted hover:text-ink">← 見積一覧</Link>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-black">
            {isNew ? "新規見積" : m.id}
            {m.status && <span className={`rounded px-2 py-0.5 text-sm ${STATUS_STYLE[m.status]}`}>{m.status}</span>}
          </h1>
          {!!m.salesIds?.length && (
            <p className="mt-1 text-xs text-muted">売上伝票：{m.salesIds.map((x) => <Link key={x} href={`/portal/denpyo/${x}`} className="mr-2 font-num font-bold text-ai hover:underline">{x}</Link>)}</p>
          )}
        </div>
        {!isNew && <button onClick={remove} className="text-sm text-muted hover:text-kohaku">削除</button>}
      </div>

      {/* header */}
      <section className="grid gap-4 rounded-2xl border border-line bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-xs font-bold text-muted lg:col-span-2">得意先 *
          <div className="mt-1 flex gap-2">
            <select value={m.customerCode || ""} onChange={(e) => pickCustomer(e.target.value)} className={`${inp} font-normal text-ink`}>
              <option value="">（マスタ外・直接入力）</option>
              {customers.map((c) => <option key={c.code} value={c.code}>{c.code} {c.name}</option>)}
            </select>
          </div>
          {!m.customerCode && <input value={m.customerName || ""} onChange={(e) => patch({ customerName: e.target.value })} placeholder="得意先名" className={`${inp} mt-2 font-normal text-ink`} />}
        </label>
        <label className="block text-xs font-bold text-muted">先方担当者
          {customer?.contacts.length ? (
            <select value={m.customerContact || ""} onChange={(e) => patch({ customerContact: e.target.value })} className={`${inp} mt-1 font-normal text-ink`}>
              <option value="">—</option>
              {customer.contacts.map((c) => <option key={c.id} value={c.name}>{c.name}{c.dept ? `（${c.dept}）` : ""}</option>)}
            </select>
          ) : <input value={m.customerContact || ""} onChange={(e) => patch({ customerContact: e.target.value })} className={`${inp} mt-1 font-normal text-ink`} />}
        </label>
        <label className="block text-xs font-bold text-muted">状態
          <select value={m.status} onChange={(e) => patch({ status: e.target.value as Mitsumori["status"] })} className={`${inp} mt-1 font-normal text-ink`}>
            {MITSUMORI_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="block text-xs font-bold text-muted lg:col-span-2">件名
          <input value={m.subject || ""} onChange={(e) => patch({ subject: e.target.value })} placeholder="例：抄紙機 駆動部 Vベルト交換用" className={`${inp} mt-1 font-normal text-ink`} />
        </label>
        <label className="block text-xs font-bold text-muted">見積日
          <input type="date" value={m.date || ""} onChange={(e) => patch({ date: e.target.value })} className={`${inp} mt-1 font-num font-normal text-ink`} />
        </label>
        <label className="block text-xs font-bold text-muted">有効期限
          <input value={m.validUntil || ""} onChange={(e) => patch({ validUntil: e.target.value })} className={`${inp} mt-1 font-normal text-ink`} />
        </label>
        <label className="block text-xs font-bold text-muted">納期
          <input value={m.delivery || ""} onChange={(e) => patch({ delivery: e.target.value })} placeholder="例：受注後 約2週間" className={`${inp} mt-1 font-normal text-ink`} />
        </label>
        <label className="block text-xs font-bold text-muted">受渡場所
          <input value={m.place || ""} onChange={(e) => patch({ place: e.target.value })} className={`${inp} mt-1 font-normal text-ink`} />
        </label>
        <label className="block text-xs font-bold text-muted">支払条件
          <input value={m.payment || ""} onChange={(e) => patch({ payment: e.target.value })} className={`${inp} mt-1 font-normal text-ink`} />
        </label>
        <label className="block text-xs font-bold text-muted">見積依頼の回答期限
          <input type="date" value={m.replyBy || ""} onChange={(e) => patch({ replyBy: e.target.value })} className={`${inp} mt-1 font-num font-normal text-ink`} />
        </label>
        <label className="block text-xs font-bold text-muted sm:col-span-2 lg:col-span-4">備考（見積書・見積依頼書に記載）
          <textarea value={m.note || ""} onChange={(e) => patch({ note: e.target.value })} rows={2} className={`${inp} mt-1 font-normal text-ink`} />
        </label>
      </section>

      {/* lines */}
      <section className="rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <h2 className="mr-auto font-bold">明細（{lines.length}）</h2>
          {m.customerCode && (
            <span className="text-xs text-muted">得意先別単価 <b className="font-num text-ink">{tanka.length}</b> 品目登録済
              {tankaHits > 0 && <button onClick={applyTanka} className="ml-2 rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-800 hover:bg-emerald-100">単価マスタを適用（{tankaHits}）</button>}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="bg-steel/60 text-left text-[11px] text-muted">
              <tr>
                <th className="w-8 px-3 py-2">#</th>
                <th className="px-1 font-bold">品番 / メーカー</th><th className="px-1 font-bold">品名 / 規格・寸法</th>
                <th className="w-20 px-1 text-right font-bold">数量</th><th className="w-20 px-1 font-bold">単位</th>
                <th className="w-48 px-1 font-bold">仕入先 / 依頼</th>
                <th className="w-28 px-1 text-right font-bold">原価（回答）</th><th className="w-28 px-1 font-bold">仕入先回答納期</th>
                <th className="w-28 px-1 text-right font-bold">売単価</th><th className="w-28 px-1 font-bold">得意先回答納期</th>
                <th className="w-24 px-2 text-right font-bold">金額 / 粗利</th><th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => {
                const amt = Math.round((l.price ?? 0) * l.qty);
                const gp = l.price && l.cost ? Math.round(((l.price - l.cost) / l.price) * 1000) / 10 : null;
                const agreed = priceOf(l.model);
                return (
                  <tr key={l.id} className="border-t border-line align-top">
                    <td className="px-3 py-2 font-num text-muted">{i + 1}</td>
                    <td className="space-y-1 px-1 py-2">
                      <input value={l.model} onChange={(e) => patchLine(l.id, { model: e.target.value })} placeholder="品番" className={`${cell} font-num font-bold`} />
                      <input value={l.maker} onChange={(e) => patchLine(l.id, { maker: e.target.value })} placeholder="メーカー" className={cell} />
                    </td>
                    <td className="space-y-1 px-1 py-2">
                      <input value={l.name} onChange={(e) => patchLine(l.id, { name: e.target.value })} placeholder="品名" className={cell} />
                      <input value={l.spec || ""} onChange={(e) => patchLine(l.id, { spec: e.target.value })} placeholder="規格・寸法" className={cell} />
                    </td>
                    <td className="px-1 py-2"><input type="number" min={1} value={l.qty} onChange={(e) => patchLine(l.id, { qty: Math.max(1, Number(e.target.value) || 1) })} className={`${cell} text-right font-num`} /></td>
                    <td className="px-1 py-2">
                      <select value={l.unit} onChange={(e) => patchLine(l.id, { unit: e.target.value })} className={cell}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
                    </td>
                    <td className="space-y-1 px-1 py-2">
                      <select value={l.supplierCode || ""} onChange={(e) => { const s = tori.find((x) => x.code === e.target.value); patchLine(l.id, { supplierCode: s?.code, supplierName: s?.name, irai: s ? true : l.irai }); }} className={cell}>
                        <option value="">（未定）</option>
                        {suppliers.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                      </select>
                      <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={l.irai} onChange={(e) => patchLine(l.id, { irai: e.target.checked })} className="accent-amber-600" />見積依頼する</label>
                    </td>
                    <td className="px-1 py-2"><input type="number" min={0} value={l.cost ?? ""} onChange={(e) => patchLine(l.id, { cost: n(e.target.value) })} placeholder="—" className={`${cell} text-right font-num`} /></td>
                    <td className="px-1 py-2"><input value={l.supplierLeadTime || ""} onChange={(e) => patchLine(l.id, { supplierLeadTime: e.target.value })} placeholder="例：在庫/2週間" className={cell} /></td>
                    <td className="px-1 py-2">
                      <input type="number" min={0} value={l.price ?? ""} onChange={(e) => patchLine(l.id, { price: n(e.target.value) })} placeholder="—" className={`${cell} text-right font-num font-bold`} />
                      {agreed !== undefined && <p className={`mt-1 text-right text-[10px] ${agreed === l.price ? "text-emerald-700" : "text-amber-700"}`}>単価マスタ {yen(agreed)}</p>}
                    </td>
                    <td className="px-1 py-2"><input value={l.leadTime || ""} onChange={(e) => patchLine(l.id, { leadTime: e.target.value })} placeholder="例：受注後10日" className={cell} /></td>
                    <td className="px-2 py-2 text-right">
                      <p className="font-num font-bold">{amt ? yen(amt) : "—"}</p>
                      {gp !== null && <p className={`font-num text-xs ${gp < 10 ? "text-kohaku" : "text-muted"}`}>粗利 {gp}%</p>}
                    </td>
                    <td className="py-2 pr-2"><button onClick={() => patch({ lines: lines.filter((x) => x.id !== l.id) })} className="text-muted hover:text-kohaku" title="削除"><Icon name="trash" className="h-4 w-4" /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line bg-steel/40 px-5 py-3"><ItemPicker onPick={addItem} /></div>
        <div className="flex flex-wrap justify-end gap-x-8 gap-y-1 border-t border-line px-5 py-3 text-sm">
          <span>原価計 <b className="font-num">{yen(t.cost)}</b></span>
          <span>粗利 <b className={`font-num ${t.rate < 10 && t.cost ? "text-kohaku" : ""}`}>{yen(t.gross)}（{t.rate}%）</b></span>
          <span>小計 <b className="font-num">{yen(t.sub)}</b></span>
          <span>消費税 <b className="font-num">{yen(t.tax)}</b></span>
          <span className="text-base">合計 <b className="font-num">{yen(t.total)}</b></span>
        </div>
      </section>

      {/* documents */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="mail" className="h-4 w-4 text-amber-700" />見積依頼（仕入先へ）</h2>
          <p className="mt-1 text-xs text-muted">「見積依頼する」にチェックした明細を、仕入先ごとに見積依頼書にします。</p>
          {iraiNoSupplier > 0 && <p className="mt-2 text-xs font-bold text-kohaku">仕入先が未定の依頼明細が {iraiNoSupplier} 件あります</p>}
          <ul className="mt-3 space-y-2">
            {iraiGroups.map(({ s, code, lines: ls }) => {
              const c = s?.contacts.find((x) => x.main) || s?.contacts[0];
              return (
                <li key={code} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-4 py-3">
                  <div className="mr-auto min-w-0">
                    <p className="font-bold">{s?.name || code}<span className="ml-2 font-num text-xs text-muted">{ls.length}品目</span></p>
                    <p className="truncate text-xs text-muted">{c ? `${c.name} 様 ・ ${c.email || "メール未登録"}` : "担当者未登録"}</p>
                  </div>
                  <button onClick={() => openDoc(`doc=irai&s=${code}`)} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs font-bold hover:border-ai"><Icon name="print" className="h-3.5 w-3.5" />依頼書 PDF</button>
                  {s && <button onClick={() => mailIrai(s, ls)} disabled={!(c?.email || s.email)} className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-40"><Icon name="mail" className="h-3.5 w-3.5" />メール作成</button>}
                </li>
              );
            })}
            {iraiGroups.length === 0 && <li className="rounded-xl border border-dashed border-line bg-white px-4 py-3 text-xs text-muted">明細の「仕入先」を選ぶと、ここに依頼先が表示されます。</li>}
          </ul>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="doc" className="h-4 w-4 text-emerald-700" />見積書（得意先へ）</h2>
          <p className="mt-1 text-xs text-muted">仕入先の回答（原価）を入れて売単価を決めたら、見積書を出力します。PDF保存してメールに添付してください。</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => openDoc("doc=sho")} disabled={!lines.length} className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-4 py-2 text-sm font-bold hover:border-ai disabled:opacity-40"><Icon name="print" className="h-4 w-4" />見積書 PDF</button>
            <button onClick={mailSho} disabled={!lines.length || !(customer?.contacts.some((c) => c.email) || customer?.email)} className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-40"><Icon name="mail" className="h-4 w-4" />送付メール作成</button>
            {m.customerCode && <button onClick={toTanka} disabled={busy || !lines.some((l) => l.price)} className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-4 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-40">売単価を得意先別単価に登録</button>}
          </div>
          {lines.some((l) => !l.price) && <p className="mt-2 text-xs text-kohaku">売単価が未入力の明細があります（見積書では「別途」と表示）。</p>}
        </div>
      </section>

      {/* save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:pl-64">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-3">
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-kohaku"}`}>{msg.text}</p>}
          {dirty && !msg && <p className="text-sm text-amber-700">未保存の変更があります</p>}
          <span className="ml-auto text-sm">見積金額 <b className="font-num text-lg">{yen(t.sub)}</b><span className="text-xs text-muted">（税抜）</span></span>
          <button onClick={toUriage} disabled={busy || !lines.length} title="この見積の明細（原価・仕入先つき）で売上伝票を作成" className="rounded-full border border-emerald-600 px-5 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-40">受注 → 売上入力</button>
          <button onClick={save} disabled={busy || (!dirty && !isNew)} className="rounded-full bg-ai px-8 py-2.5 text-sm font-bold text-white hover:bg-ai-deep disabled:opacity-40">{busy ? "保存中…" : "保存"}</button>
        </div>
      </div>
    </div>
  );
}
