"use client";

// 売上入力 / 仕入入力 — one slip like 機工マスター. Each 売上 line carries 売単価 + 原価 + 仕入先,
// so one entry gives 売上, 仕入 (売上仕入同時) and 粗利. Only lines marked 在庫 move the homepage stock.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import ItemPicker, { type PickedItem } from "@/components/master/ItemPicker";
import { UNITS, isCustomer, isSupplier, rid, yen, type Mitsumori, type Tanka, type Torihiki } from "@/lib/master/types";
import { MANUAL_SLUG, isOrder, nyukaOf, receivedOf, taxOf, type HanbaiRecord, type ShiireRecord } from "@/lib/shiire/types";

export type Kind = "uriage" | "shiire";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d as T;
}

const jstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const n = (v: string) => (v === "" ? undefined : Math.max(0, Number(v)));

type L = {
  id: string; slug?: string; model: string; name: string; maker: string; spec?: string; qty: number; unit: string;
  price?: number; cost?: number; supplierCode?: string; supplierName?: string; fromStock: boolean; note?: string; stock?: number | null;
};
type Head = {
  partyCode?: string; party: string; contact?: string; deliveryTo?: string; date: string; ref?: string; note?: string;
  mitsumoriId?: string; doShiire: boolean;
};

const TXT = {
  uriage: { title: "売上入力", party: "得意先", date: "売上日（出荷日）", ref: "得意先注番", price: "売単価", stock: "在庫から出荷", back: "/portal/kikou", color: "bg-emerald-700 hover:bg-emerald-800" },
  shiire: { title: "仕入入力", party: "仕入先", date: "仕入日（納品日）", ref: "仕入先 納品書番号", price: "仕入単価", stock: "在庫に入庫", back: "/portal/kikou?tab=shiire", color: "bg-ai hover:bg-ai-deep" },
} as const;

export default function DenpyoEditor({ kind }: { kind: Kind }) {
  const t = TXT[kind];
  const params = useSearchParams();
  const router = useRouter();
  const [tori, setTori] = useState<Torihiki[]>([]);
  const [tanka, setTanka] = useState<Tanka[]>([]);
  const [so, setSo] = useState<HanbaiRecord[]>([]);
  const [po, setPo] = useState<ShiireRecord[]>([]);
  const [h, setH] = useState<Head | null>(null);
  const [lines, setLines] = useState<L[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  // master data, history (前回売上・前回仕入) and the prefill source (見積 / 伝票複写)
  useEffect(() => {
    const from = params.get("from"), copy = params.get("copy"), cust = params.get("customer");
    Promise.all([
      api<{ items: Torihiki[] }>("/api/portal/torihiki"),
      api<{ records: HanbaiRecord[] }>("/api/portal/hanbai").catch(() => ({ records: [] as HanbaiRecord[] })),
      api<{ records: ShiireRecord[] }>("/api/portal/shiire").catch(() => ({ records: [] as ShiireRecord[] })),
      from ? api<{ item: Mitsumori }>(`/api/portal/mitsumori?id=${encodeURIComponent(from)}`).then((d) => d.item) : null,
      copy ? api<{ item: HanbaiRecord | ShiireRecord }>(`/api/portal/denpyo?id=${encodeURIComponent(copy)}`).then((d) => d.item) : null,
    ]).then(([tr, s, p, q, c]) => {
      setTori(tr.items); setSo(s.records); setPo(p.records);
      const base: Head = { party: "", date: jstToday(), doShiire: true };
      if (q) {
        setH({ ...base, partyCode: q.customerCode, party: q.customerName, contact: q.customerContact, mitsumoriId: q.id, note: q.subject && q.subject !== "御見積" ? q.subject : undefined, deliveryTo: q.place && q.place !== "御社指定場所" ? q.place : undefined });
        setLines(q.lines.map((l) => ({ id: rid(), slug: l.slug, model: l.model, name: l.name, maker: l.maker, spec: l.spec, qty: l.qty, unit: l.unit, price: l.price, cost: l.cost, supplierCode: l.supplierCode, supplierName: l.supplierName, fromStock: false })));
      } else if (c && "shipDate" in c) {
        setH({ ...base, partyCode: c.customerCode, party: c.customer, contact: c.customerContact, deliveryTo: c.deliveryTo, note: c.note });
        setLines(c.lines.map((l) => ({ id: rid(), slug: l.slug || undefined, model: l.model, name: l.name, maker: l.maker, spec: l.spec, qty: l.qty, unit: l.unit || "個", price: l.unitPrice, cost: l.cost, supplierCode: l.supplierCode, supplierName: l.supplierName, fromStock: !!l.fromStock })));
      } else if (c) {
        setH({ ...base, partyCode: c.supplierCode, party: c.supplier, note: c.note });
        setLines(c.lines.map((l) => ({ id: rid(), slug: l.slug || undefined, model: l.model, name: l.name, maker: l.maker, spec: l.spec, qty: l.qty, unit: l.unit || "個", price: l.unitCost, fromStock: l.fromStock ?? !!l.slug })));
      } else {
        const p0 = tr.items.find((x) => x.code === cust);
        const main = p0?.contacts.find((x) => x.main) || p0?.contacts[0];
        setH({ ...base, partyCode: p0?.code, party: p0?.name || "", contact: main?.name });
      }
    }).catch((e) => setMsg({ text: e.message }));
  }, [params]);

  const pc = kind === "uriage" ? h?.partyCode : undefined;
  useEffect(() => {
    if (!pc) return;
    api<{ items: Tanka[] }>(`/api/portal/tanka?customer=${pc}`).then((d) => setTanka(d.items)).catch(() => setTanka([]));
  }, [pc]);

  const parties = tori.filter(kind === "uriage" ? isCustomer : isSupplier);
  const suppliers = tori.filter(isSupplier);
  const party = tori.find((x) => x.code === h?.partyCode);
  const agreed = (model: string) => (pc && model ? tanka.find((x) => x.model === model)?.price : undefined);

  const live = (r: { status?: string }) => r.status !== "取消";
  const lastSales = (model: string) => so.filter(live).flatMap((r) => r.lines.filter((l) => l.model === model).map((l) => ({ r, l })));
  const lastBuys = (model: string) => po.filter(live).flatMap((r) => r.lines.filter((l) => l.model === model).map((l) => ({ r, l })));

  const patchH = (p: Partial<Head>) => setH((x) => ({ ...x!, ...p }));
  const patchL = (id: string, p: Partial<L>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)));

  const pickParty = (code: string) => {
    const c = tori.find((x) => x.code === code);
    const main = c?.contacts.find((x) => x.main) || c?.contacts[0];
    patchH({ partyCode: c?.code, party: c?.name || "", contact: main?.name });
  };

  const addItem = (it: PickedItem) => {
    const buy = lastBuys(it.model)[0];
    const line: L = {
      id: rid(), slug: it.slug, model: it.model, name: it.name, maker: it.maker, qty: 1, unit: "個", stock: it.stock,
      price: kind === "uriage" ? agreed(it.model) ?? lastSales(it.model).find((x) => !pc || x.r.customerCode === pc)?.l.unitPrice : buy?.l.unitCost,
      cost: kind === "uriage" ? buy?.l.unitCost : undefined,
      supplierCode: kind === "uriage" ? buy?.r.supplierCode : undefined, supplierName: kind === "uriage" ? buy?.r.supplier : undefined,
      fromStock: !!it.slug && (kind === "shiire" || (it.stock ?? 0) >= 1),
    };
    setLines((ls) => [...ls, line]); setSel(line.id);
  };

  const tot = useMemo(() => {
    const sub = lines.reduce((s, l) => s + Math.round((l.price ?? 0) * l.qty), 0);
    const cost = lines.reduce((s, l) => s + Math.round((l.cost ?? 0) * l.qty), 0);
    const tax = taxOf(sub);
    const gross = sub - cost;
    return { sub, tax, total: sub + tax, cost, gross, rate: sub ? Math.round((gross / sub) * 1000) / 10 : 0 };
  }, [lines]);

  const directLines = kind === "uriage" ? lines.filter((l) => !l.fromStock && (l.supplierCode || l.supplierName) && l.cost !== undefined) : [];
  const poCount = new Set(directLines.map((l) => l.supplierCode || l.supplierName)).size;

  const save = async () => {
    if (!h) return;
    const missing = lines.filter((l) => l.price === undefined);
    if (missing.length) { setMsg({ text: `${t.price}が未入力の明細があります（${missing.map((l) => l.model || l.name).join("、")}）` }); return; }
    setBusy(true); setMsg(null);
    const ls = lines.map((l) => ({ id: l.id, slug: l.slug, model: l.model, name: l.name, maker: l.maker, spec: l.spec, qty: l.qty, unit: l.unit, price: l.price!, cost: l.cost, supplierCode: l.supplierCode, supplierName: l.supplierName, fromStock: l.fromStock, note: l.note }));
    const payload = kind === "uriage"
      ? { kind, customerCode: h.partyCode, customer: h.party, customerContact: h.contact, deliveryTo: h.deliveryTo, shipDate: h.date, orderNo: h.ref, mitsumoriId: h.mitsumoriId, note: h.note, doShiire: h.doShiire, lines: ls }
      : { kind, supplierCode: h.partyCode, supplier: h.party, deliveredOn: h.date, slipNo: h.ref, note: h.note, lines: ls };
    try {
      const r = await api<{ record: { id: string } }>("/api/portal/denpyo", { method: "POST", body: JSON.stringify(payload) });
      router.replace(`/portal/denpyo/${r.record.id}?saved=1`);
    } catch (e) { setMsg({ text: (e as Error).message }); setBusy(false); }
  };

  if (!h) return <p className="py-20 text-center text-sm text-muted">{msg?.text || "読み込み中…"}</p>;

  const inp = "w-full rounded-lg border border-line px-3 py-2 text-sm font-normal text-ink outline-none focus:border-ai";
  const cell = "w-full rounded border border-line bg-white px-2 py-1 text-sm outline-none focus:border-ai";
  const selLine = lines.find((l) => l.id === sel);
  const hist = selLine?.model ? (kind === "uriage" ? lastSales(selLine.model) : []) : [];
  const buys = selLine?.model ? lastBuys(selLine.model) : [];

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-28">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <Link href={t.back} className="text-xs font-bold text-muted hover:text-ink">← 売上・仕入</Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-black">
            {t.title}<span className="rounded bg-steel px-2 py-0.5 text-sm font-bold text-muted">新規</span>
            {h.mitsumoriId && <Link href={`/portal/mitsumori/${h.mitsumoriId}`} className="rounded bg-indigo-50 px-2 py-0.5 font-num text-sm text-indigo-800 hover:underline">見積No {h.mitsumoriId}</Link>}
            {params.get("copy") && <span className="rounded bg-amber-50 px-2 py-0.5 font-num text-sm text-amber-800">複写元 {params.get("copy")}</span>}
          </h1>
        </div>
        <div className="flex rounded-full border border-line bg-white p-1 text-sm font-bold">
          {(["uriage", "shiire"] as const).map((k) => (
            <Link key={k} href={`/portal/denpyo/new?kind=${k}`} className={`rounded-full px-4 py-1.5 ${k === kind ? `${TXT[k].color} text-white` : "text-muted hover:text-ink"}`}>{TXT[k].title}</Link>
          ))}
        </div>
      </div>

      {kind === "shiire" && !params.get("copy") && <OpenOrders po={po} />}

      {/* header */}
      <section className="grid gap-4 rounded-2xl border border-line bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-xs font-bold text-muted lg:col-span-2">{t.party} *
          <select value={h.partyCode || ""} onChange={(e) => pickParty(e.target.value)} className={`${inp} mt-1`}>
            <option value="">（マスタ外・直接入力）</option>
            {parties.map((c) => <option key={c.code} value={c.code}>{c.code} {c.name}</option>)}
          </select>
          {!h.partyCode && <input value={h.party} onChange={(e) => patchH({ party: e.target.value })} placeholder={`${t.party}名`} className={`${inp} mt-2`} />}
          {party && <span className="mt-1 block font-normal">{[party.address, party.tel && `TEL ${party.tel}`, party.closing].filter(Boolean).join("　")}</span>}
        </label>
        {kind === "uriage" ? (
          <label className="block text-xs font-bold text-muted">得意先担当
            {party?.contacts.length ? (
              <select value={h.contact || ""} onChange={(e) => patchH({ contact: e.target.value })} className={`${inp} mt-1`}>
                <option value="">—</option>
                {party.contacts.map((c) => <option key={c.id} value={c.name}>{c.name}{c.dept ? `（${c.dept}）` : ""}</option>)}
              </select>
            ) : <input value={h.contact || ""} onChange={(e) => patchH({ contact: e.target.value })} className={`${inp} mt-1`} />}
          </label>
        ) : <div className="hidden lg:block" />}
        <label className="block text-xs font-bold text-muted">{t.date} *
          <input type="date" value={h.date} onChange={(e) => patchH({ date: e.target.value })} className={`${inp} mt-1 font-num`} />
        </label>
        {kind === "uriage" && (
          <label className="block text-xs font-bold text-muted lg:col-span-2">納入先
            <input value={h.deliveryTo || ""} onChange={(e) => patchH({ deliveryTo: e.target.value })} placeholder="空欄 = 得意先と同じ（例：○○工場 第2倉庫）" className={`${inp} mt-1`} />
          </label>
        )}
        <label className="block text-xs font-bold text-muted">{t.ref}
          <input value={h.ref || ""} onChange={(e) => patchH({ ref: e.target.value })} className={`${inp} mt-1 font-num`} />
        </label>
        <label className={`block text-xs font-bold text-muted ${kind === "uriage" ? "" : "lg:col-span-2"}`}>伝票備考
          <input value={h.note || ""} onChange={(e) => patchH({ note: e.target.value })} className={`${inp} mt-1`} />
        </label>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        {/* lines */}
        <section className="min-w-0 rounded-2xl border border-line bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
            <h2 className="mr-auto font-bold">明細（{lines.length}）</h2>
            {kind === "uriage" && pc && <span className="text-xs text-muted">得意先別単価 <b className="font-num text-ink">{tanka.length}</b> 品目</span>}
          </div>
          <div className="overflow-x-auto">
            <table className={`w-full text-sm ${kind === "uriage" ? "min-w-[1020px]" : "min-w-[760px]"}`}>
              <thead className="bg-steel/60 text-left text-[11px] text-muted">
                <tr>
                  <th className="w-8 px-3 py-2">#</th>
                  <th className="px-1 font-bold">品番 / メーカー</th><th className="px-1 font-bold">品名 / 規格・寸法</th>
                  <th className="w-20 px-1 text-right font-bold">数量</th><th className="w-20 px-1 font-bold">単位</th>
                  <th className="w-28 px-1 text-right font-bold">{t.price}</th>
                  {kind === "uriage" && <><th className="w-28 px-1 text-right font-bold">原価単価</th><th className="w-44 px-1 font-bold">仕入先</th></>}
                  <th className="w-28 px-1 font-bold">在庫</th>
                  <th className="w-28 px-2 text-right font-bold">金額{kind === "uriage" && " / 粗利"}</th><th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  const amt = Math.round((l.price ?? 0) * l.qty);
                  const gp = kind === "uriage" && l.price && l.cost !== undefined ? Math.round(((l.price - l.cost) / l.price) * 1000) / 10 : null;
                  const ag = kind === "uriage" ? agreed(l.model) : undefined;
                  const short = kind === "uriage" && l.fromStock && l.stock != null && l.qty > l.stock;
                  return (
                    <tr key={l.id} onFocus={() => setSel(l.id)} onClick={() => setSel(l.id)} className={`border-t border-line align-top ${sel === l.id ? "bg-blue-50/40" : ""}`}>
                      <td className="px-3 py-2 font-num text-muted">{i + 1}</td>
                      <td className="space-y-1 px-1 py-2">
                        <input value={l.model} onChange={(e) => patchL(l.id, { model: e.target.value, slug: undefined, fromStock: false, stock: undefined })} placeholder="品番" className={`${cell} font-num font-bold`} />
                        <input value={l.maker} onChange={(e) => patchL(l.id, { maker: e.target.value })} placeholder="メーカー" className={cell} />
                      </td>
                      <td className="space-y-1 px-1 py-2">
                        <input value={l.name} onChange={(e) => patchL(l.id, { name: e.target.value })} placeholder="品名" className={cell} />
                        <input value={l.spec || ""} onChange={(e) => patchL(l.id, { spec: e.target.value })} placeholder="規格・寸法" className={cell} />
                      </td>
                      <td className="px-1 py-2"><input type="number" min={1} value={l.qty} onChange={(e) => patchL(l.id, { qty: Math.max(1, Number(e.target.value) || 1) })} className={`${cell} text-right font-num ${short ? "border-kohaku text-kohaku" : ""}`} /></td>
                      <td className="px-1 py-2"><select value={l.unit} onChange={(e) => patchL(l.id, { unit: e.target.value })} className={cell}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></td>
                      <td className="px-1 py-2">
                        <input type="number" min={0} value={l.price ?? ""} onChange={(e) => patchL(l.id, { price: n(e.target.value) })} placeholder="—" className={`${cell} text-right font-num font-bold ${l.price === undefined ? "border-amber-400" : ""}`} />
                        {ag !== undefined && <button type="button" onClick={() => patchL(l.id, { price: ag })} className={`mt-1 block w-full text-right text-[10px] ${ag === l.price ? "text-emerald-700" : "text-amber-700 underline"}`}>単価マスタ {yen(ag)}</button>}
                      </td>
                      {kind === "uriage" && (
                        <>
                          <td className="px-1 py-2"><input type="number" min={0} value={l.cost ?? ""} onChange={(e) => patchL(l.id, { cost: n(e.target.value) })} placeholder="—" className={`${cell} text-right font-num`} /></td>
                          <td className="px-1 py-2">
                            <select value={l.supplierCode || (l.supplierName ? "__free" : "")} disabled={l.fromStock} onChange={(e) => { const s = tori.find((x) => x.code === e.target.value); patchL(l.id, { supplierCode: s?.code, supplierName: s?.name }); }} className={`${cell} disabled:bg-steel disabled:text-muted`}>
                              <option value="">{l.fromStock ? "（自社在庫）" : "（未定）"}</option>
                              {l.supplierName && !l.supplierCode && <option value="__free">{l.supplierName}</option>}
                              {suppliers.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                            </select>
                          </td>
                        </>
                      )}
                      <td className="px-1 py-2 text-xs">
                        {/* 仕入入力: a free line (new item, not in the catalogue) can also go into stock as a 手入力商品 */}
                        <label className={`flex items-center gap-1.5 ${l.slug || (kind === "shiire" && l.model.trim()) ? "" : "text-muted"}`} title={l.slug ? "" : kind === "shiire" ? "品番を入力すると、新商品（手入力商品）として在庫に登録できます" : "在庫品のみ（新商品は先に仕入で入庫してください）"}>
                          <input type="checkbox" checked={l.fromStock} disabled={!l.slug && !(kind === "shiire" && l.model.trim())}
                            onChange={(e) => patchL(l.id, l.slug ? { fromStock: e.target.checked } : { slug: MANUAL_SLUG, fromStock: e.target.checked })} className="accent-ai" />
                          {l.fromStock ? (kind === "uriage" ? "在庫出荷" : "入庫") : kind === "uriage" ? "直送・取寄" : "在庫外"}
                        </label>
                        {l.slug && l.stock != null && <p className={`mt-1 font-num ${short ? "font-bold text-kohaku" : "text-muted"}`}>在庫 {l.stock}{short && "（不足）"}</p>}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <p className="font-num font-bold">{l.price !== undefined ? yen(amt) : "—"}</p>
                        {gp !== null && <p className={`font-num text-xs ${gp < 10 ? "text-kohaku" : "text-muted"}`}>粗利 {gp}%</p>}
                      </td>
                      <td className="py-2 pr-2">
                        <button onClick={() => setLines(lines.filter((x) => x.id !== l.id))} className="text-muted hover:text-kohaku" title="行削除"><Icon name="trash" className="h-4 w-4" /></button>
                        <button onClick={() => setLines([...lines.slice(0, i + 1), { ...l, id: rid() }, ...lines.slice(i + 1)])} className="mt-2 block text-[10px] font-bold text-muted hover:text-ink" title="行複写">複写</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line bg-steel/40 px-5 py-3"><ItemPicker onPick={addItem} /></div>
          <div className="flex flex-wrap justify-end gap-x-8 gap-y-1 border-t border-line px-5 py-3 text-sm">
            {kind === "uriage" && <>
              <span>原価金額 <b className="font-num">{yen(tot.cost)}</b></span>
              <span>粗利金額 <b className={`font-num ${tot.rate < 10 && tot.cost ? "text-kohaku" : ""}`}>{yen(tot.gross)}（{tot.rate}%）</b></span>
            </>}
            <span>{kind === "uriage" ? "売上金額" : "仕入金額"} <b className="font-num">{yen(tot.sub)}</b></span>
            <span>消費税 <b className="font-num">{yen(tot.tax)}</b></span>
            <span className="text-base">税込金額 <b className="font-num">{yen(tot.total)}</b></span>
          </div>
        </section>

        {/* side: 前回売上 / 前回仕入 for the selected line */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-white p-4 text-xs">
            <h3 className="flex items-center gap-2 text-sm font-bold"><Icon name="clip" className="h-4 w-4 text-ai" />{kind === "uriage" ? "前回売上" : "前回仕入"}</h3>
            {!selLine ? <p className="mt-2 text-muted">明細を選ぶと、その品番の過去の取引が表示されます。</p> : (
              <>
                <p className="mt-1 truncate font-num font-bold text-ai">{selLine.model || selLine.name}</p>
                {kind === "uriage" && (
                  <>
                    <p className="mt-3 font-bold text-muted">売上（{pc ? "この得意先を優先" : "全得意先"}）</p>
                    <Hist rows={[...hist.filter((x) => pc && x.r.customerCode === pc), ...hist.filter((x) => !(pc && x.r.customerCode === pc))].slice(0, 5).map(({ r, l }) => ({ id: r.id, date: r.shipDate, who: r.customer, qty: l.qty, unit: l.unit, price: l.unitPrice, sub: l.cost !== undefined ? `原価 ${yen(l.cost)}` : undefined }))}
                      onUse={(price) => patchL(selLine.id, { price })} />
                  </>
                )}
                <p className="mt-3 font-bold text-muted">仕入</p>
                <Hist rows={buys.slice(0, 5).map(({ r, l }) => ({ id: r.id, date: r.deliveredOn, who: r.supplier, qty: l.qty, unit: l.unit, price: l.unitCost }))}
                  onUse={(price) => patchL(selLine.id, kind === "uriage" ? { cost: price } : { price })} useLabel={kind === "uriage" ? "原価に" : "使う"} />
              </>
            )}
          </div>
          {kind === "uriage" && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 text-xs">
              <label className="flex items-start gap-2 text-sm font-bold">
                <input type="checkbox" checked={h.doShiire} onChange={(e) => patchH({ doShiire: e.target.checked })} className="mt-0.5 accent-amber-600" />
                売上仕入同時
              </label>
              <p className="mt-1 text-muted">直送・取寄の明細（仕入先と原価があるもの）から、仕入伝票を仕入先ごとに同時作成します。</p>
              {h.doShiire && <p className="mt-2 font-bold text-amber-800">→ 仕入伝票 {poCount} 件（{directLines.length} 明細）</p>}
            </div>
          )}
        </aside>
      </div>

      {/* save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:pl-64">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-3">
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-kohaku"}`}>{msg.text}</p>}
          <span className="ml-auto text-sm">{kind === "uriage" ? "売上金額" : "仕入金額"} <b className="font-num text-lg">{yen(tot.sub)}</b><span className="text-xs text-muted">（税抜）</span></span>
          <button onClick={save} disabled={busy || !lines.length || !h.party.trim()} className={`rounded-full px-8 py-2.5 text-sm font-bold text-white disabled:opacity-40 ${t.color}`}>{busy ? "登録中…" : "登録"}</button>
        </div>
      </div>
    </div>
  );
}

function Hist({ rows, onUse, useLabel = "使う" }: { rows: { id: string; date: string; who: string; qty: number; unit?: string; price: number; sub?: string }[]; onUse: (price: number) => void; useLabel?: string }) {
  if (!rows.length) return <p className="mt-1 text-muted">記録なし</p>;
  return (
    <ul className="mt-1 divide-y divide-line/70">
      {rows.map((x, i) => (
        <li key={`${x.id}${i}`} className="flex items-center gap-2 py-1.5">
          <div className="min-w-0 flex-1">
            <p className="truncate"><span className="font-num text-muted">{x.date}</span> {x.who}</p>
            <p className="font-num">{x.qty}{x.unit || ""} × <b>{yen(x.price)}</b>{x.sub && <span className="ml-1 text-muted">{x.sub}</span>}</p>
          </div>
          <button type="button" onClick={() => onUse(x.price)} className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] font-bold hover:border-ai">{useLabel}</button>
        </li>
      ))}
    </ul>
  );
}

// 仕入 is normally registered against a 在庫注文: list the ones still waiting for goods, one click opens its 仕入登録.
function OpenOrders({ po }: { po: ShiireRecord[] }) {
  const open = po.filter((r) => r.status !== "取消" && isOrder(r) && nyukaOf(r) !== "入荷済")
    .sort((a, b) => (a.deliveredOn || "").localeCompare(b.deliveredOn || ""));
  return (
    <section className="rounded-2xl border border-amber-300 bg-amber-50/60 p-5">
      <h2 className="flex items-center gap-2 font-black">入荷待ちの在庫注文<span className="rounded-full bg-amber-500 px-2 py-0.5 font-num text-xs text-white">{open.length}件</span></h2>
      <p className="mt-1 text-xs text-muted">納品書が届いた注文をクリックして、納品書の内容（仕入日・納品書番号・数量）を入力してください。在庫注文にない仕入だけ、下の伝票に入力します。</p>
      {open.length ? (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {open.map((r) => {
            const got = receivedOf(r), st = nyukaOf(r);
            const left = r.lines.map((l, i) => ({ l, n: l.qty - (got[i] || 0) })).filter((x) => x.n > 0);
            return (
              <li key={r.id}>
                <Link href={`/portal/denpyo/${r.id}#nyuka`} className="block h-full rounded-xl border border-line bg-white p-3 hover:border-amber-500 hover:shadow-sm">
                  <div className="flex items-center gap-2 text-sm">
                    <b className="truncate">{r.supplier}</b>
                    <span className={`ml-auto shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${st === "一部入荷" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-800"}`}>{st}</span>
                  </div>
                  <div className="mt-0.5 font-num text-[11px] text-muted">{r.id}{r.deliveredOn ? `・予定 ${r.deliveredOn}` : ""}{r.slipNo ? `・${r.slipNo}` : ""}</div>
                  <div className="mt-1.5 truncate text-xs">{left.slice(0, 3).map((x) => `${x.l.model || x.l.name} 残${x.n}`).join("、")}{left.length > 3 ? ` 他${left.length - 3}件` : ""}</div>
                  <div className="mt-2 text-right text-xs font-bold text-amber-700">仕入登録 →</div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-3 text-sm text-muted">入荷待ちの在庫注文はありません。</p>}
    </section>
  );
}
