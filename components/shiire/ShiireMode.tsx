"use client";

// 社員モード for the public site. When an employee is signed in to the portal,
// a bar appears at the bottom of every page with two modes:
//   在庫注文 (order) — goods ordered from a supplier for stock. The stock does NOT
//                     change until the supplier's 納品書 is registered (仕入登録).
//   受注 (stock OUT) — a customer's order shipped from stock; lowers the stock.
// Each mode has its own cart. Items are added from the product pages, then
// confirmed in one go, which updates the homepage stock in R2 and logs the
// slip for 機工マスター.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { CUSTOMERS, MANUAL_SLUG, SUPPLIERS, isManual, lineKey, yen, type HanbaiRecord, type ShiireRecord } from "@/lib/shiire/types";
import ItemPicker, { type PickedItem } from "@/components/master/ItemPicker";
import { isCustomer, isSupplier, type Tanka, type Torihiki } from "@/lib/master/types";

export type Mode = "shiire" | "hanbai";
type Me = { id: string; name: string; dept: string };
type AddInput = { slug: string; model: string; name: string; maker: string; stock?: number };
type CartLine = AddInput & { qty: number; price: number };
type Draft = { party: string; date: string; ref: string; note: string; arrived?: boolean };
type Cart = { lines: CartLine[]; draft: Draft };
type Slip = { id: string; party: string; date: string; total: number; pending?: boolean; lines: { slug: string; model: string; name: string; price: number; qty: number; before?: number; after?: number }[] };

const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // JST
const emptyDraft = (): Draft => ({ party: "", date: today(), ref: "", note: "" });
const emptyCart = (): Cart => ({ lines: [], draft: emptyDraft() });

/** Everything that differs between the two modes. */
const MODE = {
  shiire: {
    label: "在庫注文", title: "在庫注文（発注）", sub: "仕入先に在庫用の商品を注文します。納品書が届いて「仕入登録」するまで在庫は増えません",
    api: "/api/portal/shiire", history: "/portal/kikou?tab=shiire",
    head: "bg-ai-deep", step: "text-ai-deep", btn: "bg-ai-deep hover:bg-ai", accent: "text-emerald-700",
    party: "仕入先", date: "入荷予定日", ref: "注文番号", price: "仕入単価（税抜）", total: "注文金額（税抜）",
    after: "入荷後", sign: 1, confirm: "在庫注文を登録する", doneTitle: "在庫注文を登録しました",
    empty: "「在庫注文」を押して注文する商品を追加してください。", addLg: "在庫注文カートに追加",
    tab: "在庫注文", histName: "在庫注文・仕入",
  },
  hanbai: {
    label: "受注", title: "受注出荷（出庫）", sub: "お客様の注文を登録し、在庫から出庫します",
    api: "/api/portal/hanbai", history: "/portal/kikou",
    head: "bg-emerald-800", step: "text-emerald-800", btn: "bg-emerald-700 hover:bg-emerald-800", accent: "text-amber-700",
    party: "得意先", date: "出荷日", ref: "注文番号", price: "販売単価（税抜）", total: "販売金額（税抜）",
    after: "出荷後", sign: -1, confirm: "出庫を確定する（在庫から引当）", doneTitle: "受注出荷の登録が完了しました",
    empty: "「受注」を押して注文の商品を追加してください。", addLg: "受注カートに追加",
    tab: "受注（出庫）", histName: "売上",
  },
} as const;

type Ctx = {
  me: Me | null;
  mode: Mode;
  qtyOf: (slug: string, model: string) => number;
  stockOf: (slug: string, model: string, fallback?: number) => number | undefined;
  add: (item: AddInput) => void;
};

const TradeCtx = createContext<Ctx>({ me: null, mode: "shiire", qtyOf: () => 0, stockOf: (_s, _m, f) => f, add: () => {} });
export const useTrade = () => useContext(TradeCtx);

const STORE = "satoh_trade_cart_v2";

function toSlip(mode: Mode, r: ShiireRecord | HanbaiRecord): Slip {
  if (mode === "shiire") {
    const s = r as ShiireRecord;
    // 在庫注文: the stock moves only with each 仕入登録 (arrivals); old slips carry before/after on the line
    const moves = (s.arrivals || []).filter((a) => !a.cancelledAt).flatMap((a) => a.lines);
    const pending = !!s.arrivals && moves.length === 0;
    return { id: s.id, party: s.supplier, date: s.deliveredOn, total: s.total, pending, lines: s.lines.map((l, i) => {
      const m = moves.filter((x) => x.i === i && x.before !== undefined);
      return { ...l, before: s.arrivals ? m[0]?.before : l.before, after: s.arrivals ? m.at(-1)?.after : l.after, price: l.unitCost };
    }) };
  }
  const h = r as HanbaiRecord;
  return { id: h.id, party: h.customer, date: h.shipDate, total: h.total, lines: h.lines.map((l) => ({ ...l, price: l.unitPrice })) };
}

export default function ShiireMode({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [mode, setMode] = useState<Mode>("shiire");
  const [carts, setCarts] = useState<Record<Mode, Cart>>({ shiire: emptyCart(), hanbai: emptyCart() });
  const [isOpen, setOpen] = useState(false);
  const [step, setStep] = useState<"edit" | "confirm" | "done">("edit");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Slip | null>(null);
  const [history, setHistory] = useState<Record<Mode, Slip[]>>({ shiire: [], hanbai: [] });
  const [live, setLive] = useState<Record<string, number>>({}); // stock after the last slip in this tab
  const [toast, setToast] = useState("");
  const [loaded, setLoaded] = useState(false);

  const cfg = MODE[mode];
  const { lines, draft } = carts[mode];

  // 取引先マスタ (for the party list) and the 得意先別単価 of the chosen customer
  const [tori, setTori] = useState<Torihiki[]>([]);
  const [tanka, setTanka] = useState<Record<string, number>>({});
  useEffect(() => {
    fetch("/api/portal/torihiki", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { items: [] })).then((d) => setTori(d.items || [])).catch(() => {});
  }, []);
  const hanbaiParty = carts.hanbai.draft.party.trim();
  const customerCode = tori.find((t) => isCustomer(t) && t.name === hanbaiParty)?.code;
  useEffect(() => {
    if (!customerCode) return;
    let alive = true;
    fetch(`/api/portal/tanka?customer=${customerCode}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: Tanka[] }) => { if (alive) setTanka(Object.fromEntries((d.items || []).filter((t) => t.price).map((t) => [t.model, t.price]))); })
      .catch(() => {});
    return () => { alive = false; };
  }, [customerCode]);
  const agreedOf = (m: Mode, model: string) => (m === "hanbai" && customerCode ? tanka[model] : undefined);

  useEffect(() => {
    let alive = true;
    fetch("/api/portal/me", { cache: "no-store" })
      .then((r) => r.json())
      .then(async ({ me }: { me: Me | null }) => {
        if (!alive || !me) return;
        setMe(me);
        try {
          const saved = JSON.parse(localStorage.getItem(STORE) || "null");
          if (saved?.owner === me.id) {
            setCarts({
              shiire: { lines: saved.carts?.shiire?.lines || [], draft: { ...emptyDraft(), ...saved.carts?.shiire?.draft } },
              hanbai: { lines: saved.carts?.hanbai?.lines || [], draft: { ...emptyDraft(), ...saved.carts?.hanbai?.draft } },
            });
            if (saved.mode === "hanbai") setMode("hanbai");
          }
        } catch {}
        const q = new URLSearchParams(location.search);
        if (q.get("hanbai") === "1") { setMode("hanbai"); setOpen(true); }
        else if (q.get("shiire") === "1") { setMode("shiire"); setOpen(true); }
        setLoaded(true);
        const get = (m: Mode) => fetch(MODE[m].api, { cache: "no-store" }).then((r) => (r.ok ? r.json() : { records: [] }));
        const [s, h] = await Promise.all([get("shiire"), get("hanbai")]);
        if (alive) setHistory({
          shiire: (s.records || []).map((r: ShiireRecord) => toSlip("shiire", r)),
          hanbai: (h.records || []).map((r: HanbaiRecord) => toSlip("hanbai", r)),
        });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (me && loaded) localStorage.setItem(STORE, JSON.stringify({ owner: me.id, mode, carts }));
  }, [me, loaded, mode, carts]);

  // Most recent unit price per item in this mode, to prefill and to compare.
  const last = useMemo(() => {
    const m: Record<string, { price: number; party: string; date: string }> = {};
    for (const r of history[mode]) for (const l of r.lines) {
      const k = lineKey(l.slug, l.model);
      if (!m[k]) m[k] = { price: l.price, party: r.party, date: r.date };
    }
    return m;
  }, [history, mode]);

  const updateCart = useCallback((m: Mode, fn: (c: Cart) => Cart) => setCarts((cs) => ({ ...cs, [m]: fn(cs[m]) })), []);

  const add = useCallback((item: AddInput) => {
    updateCart(mode, (c) => {
      const i = c.lines.findIndex((l) => l.slug === item.slug && l.model === item.model);
      const ls = i >= 0
        ? c.lines.map((l, j) => (j === i ? { ...l, qty: l.qty + 1, stock: item.stock } : l))
        : [...c.lines, { ...item, qty: 1, price: agreedOf(mode, item.model) ?? last[lineKey(item.slug, item.model)]?.price ?? 0 }];
      return { ...c, lines: ls };
    });
    setStep("edit");
    setToast(`${item.model || item.name} を${MODE[mode].label}カートに追加しました`);
    window.setTimeout(() => setToast(""), 1800);
  }, [mode, last, updateCart, tanka]); // eslint-disable-line react-hooks/exhaustive-deps

  const qtyOf = useCallback(
    (slug: string, model: string) => lines.find((l) => l.slug === slug && l.model === model)?.qty ?? 0,
    [lines],
  );
  const stockOf = useCallback((slug: string, model: string, fallback?: number) => live[lineKey(slug, model)] ?? fallback, [live]);

  const setLine = (i: number, patch: Partial<CartLine>) => updateCart(mode, (c) => ({ ...c, lines: c.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  const removeLine = (i: number) => updateCart(mode, (c) => ({ ...c, lines: c.lines.filter((_, j) => j !== i) }));
  const setDraft = (d: Draft) => updateCart(mode, (c) => ({ ...c, draft: d }));

  const switchMode = (m: Mode) => { setMode(m); setStep("edit"); setError(""); setDone(null); setNewItem(null); setPickErr(""); };

  // Add from the search box in the cart: catalogue items, 手入力商品, or (仕入 only) a brand-new item typed in by hand.
  const [newItem, setNewItem] = useState<{ model: string; name: string; maker: string } | null>(null);
  const [pickErr, setPickErr] = useState("");
  const onPick = (it: PickedItem) => {
    setPickErr("");
    if (it.slug) {
      const st = stockOf(it.slug, it.model, it.stock ?? undefined);
      if (mode === "hanbai" && !st) { setPickErr(`${it.model || it.name} は在庫がないため受注出荷できません`); return; }
      add({ slug: it.slug, model: it.model, name: it.name, maker: it.maker, stock: st ?? 0 });
      return;
    }
    if (mode === "hanbai") { setPickErr("在庫にない商品は受注出荷できません。新商品は先に「在庫注文」して、入荷したら仕入登録してください。"); return; }
    setNewItem({ model: it.model, name: "", maker: "" });
  };
  const addNewItem = () => {
    if (!newItem || !newItem.model.trim() || !newItem.name.trim()) return;
    add({ slug: MANUAL_SLUG, model: newItem.model.trim(), name: newItem.name.trim(), maker: newItem.maker.trim() });
    setNewItem(null);
  };

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * (l.price || 0), 0);
  const missingPrice = lines.some((l) => !l.price);
  const nowOf = (l: CartLine) => live[lineKey(l.slug, l.model)] ?? l.stock;
  const shortLines = mode === "hanbai" ? lines.filter((l) => l.qty > (nowOf(l) ?? 0)) : [];
  const canConfirm = lines.length > 0 && draft.party.trim() && draft.date && lines.every((l) => l.qty > 0) && shortLines.length === 0;
  const parties = Array.from(new Set([...tori.filter(mode === "shiire" ? isSupplier : isCustomer).map((t) => t.name), ...(mode === "shiire" ? SUPPLIERS : CUSTOMERS), ...history[mode].map((r) => r.party)]));
  const otherCount = carts[mode === "shiire" ? "hanbai" : "shiire"].lines.reduce((s, l) => s + l.qty, 0);

  async function submit() {
    setBusy(true);
    setError("");
    const base = lines.map(({ slug, model, name, maker, qty, price }) => ({ slug, model, name, maker, qty, p: price || 0 }));
    const body = mode === "shiire"
      ? { supplier: draft.party, deliveredOn: draft.date, slipNo: draft.ref, note: draft.note, arrived: !!draft.arrived, lines: base.map(({ p, ...l }) => ({ ...l, unitCost: p })) }
      : { customer: draft.party, shipDate: draft.date, orderNo: draft.ref, note: draft.note, lines: base.map(({ p, ...l }) => ({ ...l, unitPrice: p })) };
    try {
      const res = await fetch(cfg.api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "処理に失敗しました");
      const slip = toSlip(mode, data.record);
      setDone(slip);
      setHistory((h) => ({ ...h, [mode]: [slip, ...h[mode]] }));
      setLive((r) => ({ ...r, ...Object.fromEntries(slip.lines.filter((l) => l.after !== undefined).map((l) => [lineKey(l.slug, l.model), l.after!])) }));
      updateCart(mode, () => emptyCart());
      setStep("done");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "処理に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  const ctx = useMemo<Ctx>(() => ({ me, mode, qtyOf, stockOf, add }), [me, mode, qtyOf, stockOf, add]);

  return (
    <TradeCtx.Provider value={ctx}>
      {children}
      {me && (
        <>
          {/* keeps the bottom bar from covering the page footer */}
          <div className="h-20" aria-hidden />

          {/* Employee bar: mode switch + cart */}
          <div className="fixed bottom-4 left-1/2 z-[55] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-ink/95 p-1.5 pl-4 text-xs text-white shadow-2xl backdrop-blur">
            <span className="hidden items-center gap-2 sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-400" />社員モード：<b>{me.name}</b></span>
            <div className="flex rounded-full bg-white/10 p-0.5" role="tablist" aria-label="入力モード">
              {(["shiire", "hanbai"] as const).map((m) => (
                <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
                  className={`rounded-full px-3 py-1.5 font-bold transition ${mode === m ? (m === "shiire" ? "bg-ai text-white" : "bg-emerald-600 text-white") : "text-white/70 hover:text-white"}`}>
                  {MODE[m].tab}
                </button>
              ))}
            </div>
            <button onClick={() => setOpen(true)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold ${cfg.btn}`}>
              <Icon name="cart" className="h-4 w-4" />{cfg.label}カート
              <span className={`grid h-5 min-w-5 place-items-center rounded-full px-1 font-num ${count ? "bg-kohaku" : "bg-white/20"}`}>{count}</span>
            </button>
            <Link href={cfg.history} className="rounded-full bg-white/15 px-3 py-1.5 font-bold hover:bg-white/25">ポータル</Link>
          </div>

          {toast && (
            <div className="fixed bottom-20 left-1/2 z-[56] -translate-x-1/2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xl">
              <Icon name="check" className="mr-1 inline h-4 w-4" />{toast}
            </div>
          )}

          {/* Drawer */}
          {isOpen && <div className="fixed inset-0 z-[58] bg-black/30" onClick={() => setOpen(false)} />}
          <aside
            className={`fixed right-0 top-0 z-[59] flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl transition-transform duration-300 ${isOpen ? "translate-x-0" : "translate-x-full"}`}
            aria-hidden={!isOpen}
          >
            <header className={`${cfg.head} px-5 py-4 text-white transition-colors`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.2em] text-white/60">機工マスター連携</p>
                  <h2 className="text-lg font-black">{cfg.title}</h2>
                </div>
                <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="閉じる"><Icon name="x" className="h-5 w-5" /></button>
              </div>
              <div className="mt-3 grid grid-cols-2 rounded-full bg-black/20 p-0.5 text-xs font-bold">
                {(["shiire", "hanbai"] as const).map((m) => (
                  <button key={m} onClick={() => switchMode(m)} disabled={busy}
                    className={`rounded-full py-1.5 ${mode === m ? `bg-white ${MODE[m].step}` : "text-white/70 hover:text-white"}`}>
                    {MODE[m].tab}
                    {m !== mode && otherCount > 0 && <span className="ml-1 rounded-full bg-kohaku px-1.5 font-num text-white">{otherCount}</span>}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-white/70">{cfg.sub}</p>
              <ol className="mt-2 flex gap-1 text-[11px] font-bold">
                {(["edit", "confirm", "done"] as const).map((s, i) => (
                  <li key={s} className={`flex-1 rounded-full px-2 py-1 text-center ${step === s ? `bg-white ${cfg.step}` : "bg-white/10 text-white/60"}`}>
                    {i + 1}. {s === "edit" ? "入力" : s === "confirm" ? "確認" : "完了"}
                  </li>
                ))}
              </ol>
            </header>

            {step === "done" && done ? (
              <div className="flex-1 overflow-y-auto p-5">
                <div className="rounded-2xl bg-emerald-50 p-5 text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-white"><Icon name="check" className="h-6 w-6" /></span>
                  <p className="mt-3 text-lg font-black">{cfg.doneTitle}</p>
                  <p className="mt-1 font-num text-sm text-muted">{done.id} ・ {done.party}</p>
                </div>
                <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
                  {done.lines.map((l) => (
                    <li key={lineKey(l.slug, l.model)} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0"><p className="truncate font-num font-bold">{l.model || l.name}</p><p className="truncate text-xs text-muted">{l.name} ・ {l.qty}点</p></div>
                      <p className="shrink-0 font-num text-sm">{l.after !== undefined ? <>在庫 {l.before} → <b className={cfg.accent}>{l.after}</b></> : <span className="font-bold text-amber-700">入荷待ち</span>}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-right text-sm">{cfg.total.replace("（税抜）", "")} <b className="font-num text-lg">{yen(done.total)}</b></p>
                {done.pending ? (
                  <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">まだ在庫は増えていません。納品書が届いたら <Link href={`/portal/denpyo/${done.id}#nyuka`} className="font-bold underline">{done.id} の仕入登録</Link> で入荷数を入力すると在庫に入ります（機工マスターの「{cfg.histName}」タブの「入荷待ち」からも開けます）。</p>
                ) : (
                  <p className="mt-4 text-xs leading-relaxed text-muted">ホームページの在庫数に反映済みです。履歴は機工マスターの「{cfg.histName}」タブで確認できます。</p>
                )}
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button onClick={() => { setStep("edit"); setDone(null); }} className="rounded-full border border-line px-4 py-2.5 text-sm font-bold hover:border-ai">続けて入力</button>
                  <Link href={cfg.history} className={`rounded-full px-4 py-2.5 text-center text-sm font-bold text-white ${cfg.btn}`}>{cfg.label}履歴を見る</Link>
                </div>
              </div>
            ) : (
              <>
                {step === "edit" && (
                  <div className="border-b border-line bg-steel/40 px-5 py-3">
                    <ItemPicker onPick={onPick} placeholder={mode === "shiire" ? "品番・品名・メーカーで検索して在庫注文に追加" : "品番・品名・メーカーで検索して受注に追加"} />
                    {pickErr && <p className="mt-2 text-[11px] font-bold text-kohaku">{pickErr}</p>}
                    {mode === "shiire" && !newItem && (
                      <button type="button" onClick={() => { setNewItem({ model: "", name: "", maker: "" }); setPickErr(""); }} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-ai hover:underline">
                        <Icon name="plus" className="h-3.5 w-3.5" />カタログにない新商品を手入力
                      </button>
                    )}
                    {mode === "shiire" && newItem && (
                      <div className="mt-2 space-y-2 rounded-xl border border-ai/30 bg-white p-3 text-sm">
                        <p className="text-[11px] font-bold text-ai">新商品（手入力）— 在庫に新しく登録されます</p>
                        <div className="grid grid-cols-2 gap-2">
                          <input value={newItem.model} onChange={(e) => setNewItem({ ...newItem, model: e.target.value })} placeholder="品番 *" className="rounded-lg border border-line px-3 py-2 font-num outline-none focus:border-ai" />
                          <input value={newItem.maker} onChange={(e) => setNewItem({ ...newItem, maker: e.target.value })} placeholder="メーカー" className="rounded-lg border border-line px-3 py-2 outline-none focus:border-ai" />
                        </div>
                        <input value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") addNewItem(); }} placeholder="品名 *" className="w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-ai" />
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setNewItem(null)} className="rounded-full border border-line px-4 py-1.5 text-xs font-bold hover:border-ai">キャンセル</button>
                          <button type="button" onClick={addNewItem} disabled={!newItem.model.trim() || !newItem.name.trim()} className={`rounded-full px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40 ${cfg.btn}`}>在庫注文カートに追加</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <div className="flex-1 overflow-y-auto">
                  {lines.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted">
                      <Icon name="cart" className="mx-auto h-10 w-10 text-line" />
                      <p className="mt-3 font-bold text-ink">{cfg.label}カートは空です</p>
                      <p className="mt-1 leading-relaxed">商品ページの型番一覧で<br />{cfg.empty}<br />上の検索欄からも追加できます。</p>
                      <Link href="/inventory" onClick={() => setOpen(false)} className="mt-4 inline-block rounded-full border border-line px-4 py-2 font-bold text-ai hover:border-ai">在庫商品一覧へ</Link>
                    </div>
                  ) : (
                    <ul className="divide-y divide-line">
                      {lines.map((l, i) => {
                        const prev = last[lineKey(l.slug, l.model)];
                        const now = nowOf(l);
                        const after = now === undefined ? undefined : now + cfg.sign * l.qty;
                        const short = mode === "hanbai" && l.qty > (now ?? 0);
                        return (
                          <li key={lineKey(l.slug, l.model)} className={`px-5 py-4 ${short ? "bg-rose-50/60" : ""}`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-num text-base font-bold">{l.model || "—"}</p>
                                <p className="truncate text-xs text-muted">
                                  {isManual(l.slug) && <span className="mr-1 rounded bg-ai/10 px-1.5 py-0.5 text-[10px] font-bold text-ai">新商品</span>}
                                  {[l.maker, l.name].filter(Boolean).join(" ・ ")}
                                </p>
                              </div>
                              {step === "edit" && (
                                <button onClick={() => removeLine(i)} className="rounded p-1 text-muted hover:bg-steel hover:text-kohaku" aria-label="削除"><Icon name="x" className="h-4 w-4" /></button>
                              )}
                            </div>
                            {step === "edit" ? (
                              <div className="mt-3 grid grid-cols-[auto_1fr] items-end gap-3">
                                <div>
                                  <p className="mb-1 text-[10px] font-bold text-muted">数量</p>
                                  <div className="flex items-center rounded-lg border border-line">
                                    <button onClick={() => setLine(i, { qty: Math.max(1, l.qty - 1) })} className="p-2 text-muted hover:text-ink" aria-label="減らす"><Icon name="minus" className="h-3.5 w-3.5" /></button>
                                    <input
                                      value={l.qty}
                                      onChange={(e) => setLine(i, { qty: Math.max(0, Math.min(100000, Number(e.target.value.replace(/\D/g, "")) || 0)) })}
                                      inputMode="numeric"
                                      className="w-12 text-center font-num text-sm font-bold outline-none"
                                    />
                                    <button onClick={() => setLine(i, { qty: l.qty + 1 })} className="p-2 text-muted hover:text-ink" aria-label="増やす"><Icon name="plus" className="h-3.5 w-3.5" /></button>
                                  </div>
                                </div>
                                <div>
                                  <p className="mb-1 text-[10px] font-bold text-muted">{cfg.price}</p>
                                  <div className={`flex items-center rounded-lg border px-2 ${l.price ? "border-line" : "border-amber-400 bg-amber-50/50"}`}>
                                    <span className="text-sm text-muted">¥</span>
                                    <input
                                      value={l.price ? l.price.toLocaleString("ja-JP") : ""}
                                      onChange={(e) => setLine(i, { price: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                                      inputMode="numeric"
                                      placeholder="0"
                                      className="w-full bg-transparent px-1 py-2 text-right font-num text-sm font-bold outline-none"
                                    />
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <p className="mt-2 flex justify-between font-num text-sm"><span>{l.qty} × {yen(l.price || 0)}</span><b>{yen(l.qty * (l.price || 0))}</b></p>
                            )}
                            <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-[11px] text-muted">
                              <span>
                                現在庫 <b className="font-num text-ink">{now ?? "—"}</b>
                                {after !== undefined && <> → {cfg.after} <b className={`font-num ${after < 0 ? "text-kohaku" : cfg.accent}`}>{after}</b></>}
                              </span>
                              {prev && <span>前回 {yen(prev.price)}（{prev.party}・{prev.date.slice(5).replace("-", "/")}）</span>}
                              {agreedOf(mode, l.model) !== undefined && (agreedOf(mode, l.model) === l.price
                                ? <span className="text-emerald-700">得意先別単価 {yen(agreedOf(mode, l.model)!)}</span>
                                : <button type="button" onClick={() => setLine(i, { price: agreedOf(mode, l.model) })} className="font-bold text-amber-700 underline">得意先別単価 {yen(agreedOf(mode, l.model)!)} を適用</button>)}
                            </div>
                            {short && <p className="mt-1 text-[11px] font-bold text-kohaku">在庫が足りません（在庫 {now ?? 0} 点）</p>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {lines.length > 0 && (
                  <footer className="border-t border-line bg-steel/60 p-5">
                    {step === "edit" ? (
                      <div className="space-y-2.5 text-sm">
                        <label className="block">
                          <span className="mb-1 block text-[10px] font-bold text-muted">{cfg.party} *</span>
                          <input list={`parties-${mode}`} value={draft.party} onChange={(e) => setDraft({ ...draft, party: e.target.value })} placeholder="選択または入力"
                            className="w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-ai" />
                          <datalist id={`parties-${mode}`}>{parties.map((s) => <option key={s} value={s} />)}</datalist>
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="mb-1 block text-[10px] font-bold text-muted">{cfg.date} *</span>
                            <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                              className="w-full rounded-lg border border-line bg-white px-2 py-2 font-num outline-none focus:border-ai" />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[10px] font-bold text-muted">{cfg.ref}</span>
                            <input value={draft.ref} onChange={(e) => setDraft({ ...draft, ref: e.target.value })} placeholder="任意"
                              className="w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-ai" />
                          </label>
                        </div>
                        <input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="備考（任意）"
                          className="w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-ai" />
                        {mode === "shiire" && (
                          <label className="flex items-start gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs">
                            <input type="checkbox" checked={!!draft.arrived} onChange={(e) => setDraft({ ...draft, arrived: e.target.checked })} className="mt-0.5 accent-ai" />
                            <span><b>もう入荷している</b>（今日の日付で仕入登録して、すぐ在庫に入れる）<span className="block text-muted">通常はチェックなし：注文だけ登録し、納品書が届いたら仕入登録します。</span></span>
                          </label>
                        )}
                      </div>
                    ) : (
                      <dl className="space-y-1 text-sm">
                        <div className="flex justify-between"><dt className="text-muted">{cfg.party}</dt><dd className="font-bold">{draft.party}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted">{cfg.date}</dt><dd className="font-num">{draft.date}</dd></div>
                        {draft.ref && <div className="flex justify-between"><dt className="text-muted">{cfg.ref}</dt><dd>{draft.ref}</dd></div>}
                        {draft.note && <div className="flex justify-between gap-4"><dt className="text-muted">備考</dt><dd className="truncate">{draft.note}</dd></div>}
                        {mode === "shiire" && <div className="flex justify-between"><dt className="text-muted">在庫</dt><dd className={`font-bold ${draft.arrived ? "text-emerald-700" : "text-amber-700"}`}>{draft.arrived ? "入荷済み：すぐ在庫に入れる" : "入荷待ち：まだ在庫は増えない"}</dd></div>}
                        <div className="flex justify-between"><dt className="text-muted">担当</dt><dd>{me.name}</dd></div>
                      </dl>
                    )}

                    <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
                      <span className="text-xs text-muted">{lines.length}品目 ・ {count}点</span>
                      <span className="text-right"><span className="block text-[10px] text-muted">{cfg.total}</span><b className="font-num text-xl">{yen(total)}</b></span>
                    </div>
                    {step === "edit" && missingPrice && <p className="mt-2 text-[11px] text-amber-700">※ 単価が未入力の行があります（¥0で登録されます）</p>}
                    {shortLines.length > 0 && <p className="mt-2 text-[11px] font-bold text-kohaku">※ 在庫が足りない行があります。数量を減らすか、先に入荷分を仕入登録してください。</p>}
                    {error && <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-kohaku">{error}</p>}

                    {step === "edit" ? (
                      <button disabled={!canConfirm} onClick={() => setStep("confirm")}
                        className={`mt-3 w-full rounded-full py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40 ${cfg.btn}`}>
                        内容を確認する
                      </button>
                    ) : (
                      <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
                        <button onClick={() => setStep("edit")} disabled={busy} className="rounded-full border border-line bg-white px-5 py-3 text-sm font-bold hover:border-ai">戻る</button>
                        <button onClick={submit} disabled={busy} className="rounded-full bg-kohaku py-3 text-sm font-bold text-white hover:bg-kohaku-dark disabled:opacity-60">
                          {busy ? "処理中…" : mode === "shiire" && draft.arrived ? "注文＋仕入を登録する（在庫に入れる）" : cfg.confirm}
                        </button>
                      </div>
                    )}
                  </footer>
                )}
              </>
            )}
          </aside>
        </>
      )}
    </TradeCtx.Provider>
  );
}

/** Add-to-cart button next to a model. Follows the current mode; renders nothing for the public. */
export function AddToShiire({ slug, model, name, maker, stock, size = "sm" }: AddInput & { size?: "sm" | "lg" }) {
  const { me, mode, add, qtyOf, stockOf } = useTrade();
  if (!me) return null;
  const cfg = MODE[mode];
  const inCart = qtyOf(slug, model);
  const current = stockOf(slug, model, stock);
  const big = size === "lg";
  const noStock = mode === "hanbai" && !current;
  return (
    <button
      type="button"
      disabled={noStock}
      title={noStock ? "在庫がないため受注出荷できません" : `${cfg.label}カートに追加`}
      onClick={() => add({ slug, model, name, maker, stock: current })}
      className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap font-bold transition disabled:cursor-not-allowed disabled:bg-steel disabled:text-muted ${
        inCart ? "bg-kohaku text-white hover:bg-kohaku-dark" : `${cfg.btn} text-white`
      } ${big ? "h-9 rounded-full px-4 text-sm" : "w-[4.5rem] self-stretch text-xs"}`}
    >
      <Icon name={inCart ? "check" : "plus"} className={big ? "h-4 w-4" : "h-3.5 w-3.5"} />
      {noStock ? "在庫なし" : inCart ? `${big ? "カート " : ""}${inCart}点` : big ? cfg.addLg : cfg.label}
    </button>
  );
}
