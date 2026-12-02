"use client";

// 社員モード for the public inventory pages: when an employee is signed in to
// the portal, a 仕入カート appears at the screen edge. Items are added from the
// product pages, then received (入庫) in one go, which raises the homepage
// stock in R2 and logs the purchase for 機工マスター.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import { SUPPLIERS, lineKey, yen, type ShiireLine, type ShiireRecord } from "@/lib/shiire/types";

type Me = { id: string; name: string; dept: string };
type CartLine = ShiireLine & { stock?: number };
type Draft = { supplier: string; deliveredOn: string; slipNo: string; note: string };
type AddInput = { slug: string; model: string; name: string; maker: string; stock?: number };

type Ctx = {
  me: Me | null;
  lines: CartLine[];
  received: Record<string, number>; // stock after the last 入庫 in this tab
  add: (item: AddInput) => void;
  qtyOf: (slug: string, model: string) => number;
  open: () => void;
};

const ShiireCtx = createContext<Ctx>({ me: null, lines: [], received: {}, add: () => {}, qtyOf: () => 0, open: () => {} });
export const useShiire = () => useContext(ShiireCtx);

const STORE = "satoh_shiire_cart_v1";
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // JST
const emptyDraft = (): Draft => ({ supplier: "", deliveredOn: today(), slipNo: "", note: "" });

export default function ShiireMode({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [isOpen, setOpen] = useState(false);
  const [step, setStep] = useState<"edit" | "confirm" | "done">("edit");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<ShiireRecord | null>(null);
  const [history, setHistory] = useState<ShiireRecord[]>([]);
  const [received, setReceived] = useState<Record<string, number>>({});
  const [toast, setToast] = useState("");
  const [loaded, setLoaded] = useState(false);

  // Who is signed in + restore the cart + last costs from 仕入履歴.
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
            setLines(saved.lines || []);
            setDraft({ ...emptyDraft(), ...saved.draft });
          }
        } catch {}
        setLoaded(true);
        if (new URLSearchParams(location.search).get("shiire") === "1") setOpen(true);
        const h = await fetch("/api/portal/shiire", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { records: [] }));
        if (alive) setHistory(h.records || []);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (me && loaded) localStorage.setItem(STORE, JSON.stringify({ owner: me.id, lines, draft }));
  }, [me, loaded, lines, draft]);

  // Most recent unit cost / supplier per item, to prefill and to compare.
  const last = useMemo(() => {
    const m: Record<string, { cost: number; supplier: string; date: string }> = {};
    for (const r of history) for (const l of r.lines) {
      const k = lineKey(l.slug, l.model);
      if (!m[k]) m[k] = { cost: l.unitCost, supplier: r.supplier, date: r.deliveredOn };
    }
    return m;
  }, [history]);

  const add = useCallback((item: AddInput) => {
    setLines((ls) => {
      const i = ls.findIndex((l) => l.slug === item.slug && l.model === item.model);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
      return [...ls, { ...item, qty: 1, unitCost: last[lineKey(item.slug, item.model)]?.cost ?? 0 }];
    });
    setStep("edit");
    setToast(`${item.model || item.name} をカートに追加しました`);
    window.setTimeout(() => setToast(""), 1800);
  }, [last]);

  const qtyOf = useCallback(
    (slug: string, model: string) => lines.find((l) => l.slug === slug && l.model === model)?.qty ?? 0,
    [lines],
  );

  const setLine = (i: number, patch: Partial<CartLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const removeLine = (i: number) => setLines((ls) => ls.filter((_, j) => j !== i));

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * (l.unitCost || 0), 0);
  const missingCost = lines.some((l) => !l.unitCost);
  const canConfirm = lines.length > 0 && draft.supplier.trim() && draft.deliveredOn && lines.every((l) => l.qty > 0);
  const suppliers = Array.from(new Set([...SUPPLIERS, ...history.map((r) => r.supplier)]));

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/portal/shiire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, lines: lines.map(({ slug, model, name, maker, qty, unitCost }) => ({ slug, model, name, maker, qty, unitCost: unitCost || 0 })) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "入庫処理に失敗しました");
      const rec = data.record as ShiireRecord;
      setDone(rec);
      setHistory((h) => [rec, ...h]);
      setReceived((r) => ({ ...r, ...Object.fromEntries(rec.lines.map((l) => [lineKey(l.slug, l.model), l.after])) }));
      setLines([]);
      setDraft(emptyDraft());
      setStep("done");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "入庫処理に失敗しました");
    } finally {
      setBusy(false);
    }
  }

  const ctx = useMemo<Ctx>(() => ({ me, lines, received, add, qtyOf, open: () => setOpen(true) }), [me, lines, received, add, qtyOf]);

  return (
    <ShiireCtx.Provider value={ctx}>
      {children}
      {me && (
        <>
          {/* Edge tab */}
          {!isOpen && (
            <button
              onClick={() => setOpen(true)}
              className="fixed right-0 top-1/2 z-[55] flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-2xl bg-ai-deep px-3 py-4 text-white shadow-2xl hover:bg-ai"
              aria-label="仕入カートを開く"
            >
              <Icon name="cart" className="h-5 w-5" />
              <span className="text-xs font-bold [writing-mode:vertical-rl]">仕入カート</span>
              <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1 font-num text-xs font-bold ${count ? "bg-kohaku" : "bg-white/20"}`}>{count}</span>
            </button>
          )}

          {/* Employee-mode pill */}
          <div className="fixed bottom-4 left-1/2 z-[55] flex -translate-x-1/2 items-center gap-3 rounded-full bg-ink/90 py-1.5 pl-4 pr-1.5 text-xs text-white shadow-xl backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>社員モード：<b>{me.name}</b>（仕入入力）</span>
            <Link href="/portal/kikou?tab=shiire" className="rounded-full bg-white/15 px-3 py-1 font-bold hover:bg-white/25">ポータルへ戻る</Link>
          </div>

          {toast && (
            <div className="fixed bottom-16 left-1/2 z-[56] -translate-x-1/2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xl">
              <Icon name="check" className="mr-1 inline h-4 w-4" />{toast}
            </div>
          )}

          {/* Drawer */}
          {isOpen && <div className="fixed inset-0 z-[58] bg-black/30" onClick={() => setOpen(false)} />}
          <aside
            className={`fixed right-0 top-0 z-[59] flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl transition-transform duration-300 ${isOpen ? "translate-x-0" : "translate-x-full"}`}
            aria-hidden={!isOpen}
          >
            <header className="bg-ai-deep px-5 py-4 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.2em] text-blue-200">機工マスター連携</p>
                  <h2 className="text-lg font-black">仕入入庫</h2>
                </div>
                <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="閉じる"><Icon name="x" className="h-5 w-5" /></button>
              </div>
              <ol className="mt-3 flex gap-1 text-[11px] font-bold">
                {(["edit", "confirm", "done"] as const).map((s, i) => (
                  <li key={s} className={`flex-1 rounded-full px-2 py-1 text-center ${step === s ? "bg-white text-ai-deep" : "bg-white/10 text-blue-200"}`}>
                    {i + 1}. {s === "edit" ? "入力" : s === "confirm" ? "確認" : "完了"}
                  </li>
                ))}
              </ol>
            </header>

            {step === "done" && done ? (
              <div className="flex-1 overflow-y-auto p-5">
                <div className="rounded-2xl bg-emerald-50 p-5 text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-white"><Icon name="check" className="h-6 w-6" /></span>
                  <p className="mt-3 text-lg font-black">入庫が完了しました</p>
                  <p className="mt-1 font-num text-sm text-muted">{done.id} ・ {done.supplier}</p>
                </div>
                <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
                  {done.lines.map((l) => (
                    <li key={lineKey(l.slug, l.model)} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0"><p className="truncate font-num font-bold">{l.model || l.name}</p><p className="truncate text-xs text-muted">{l.name}</p></div>
                      <p className="shrink-0 font-num text-sm">在庫 {l.before} → <b className="text-emerald-700">{l.after}</b></p>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-right text-sm">仕入金額 <b className="font-num text-lg">{yen(done.total)}</b></p>
                <p className="mt-4 text-xs leading-relaxed text-muted">ホームページの在庫数に反映済みです。仕入履歴は機工マスターの「仕入履歴」で確認できます。</p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button onClick={() => { setStep("edit"); setDone(null); }} className="rounded-full border border-line px-4 py-2.5 text-sm font-bold hover:border-ai">続けて入力</button>
                  <Link href="/portal/kikou?tab=shiire" className="rounded-full bg-ai px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-ai-deep">仕入履歴を見る</Link>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto">
                  {lines.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted">
                      <Icon name="cart" className="mx-auto h-10 w-10 text-line" />
                      <p className="mt-3 font-bold text-ink">カートは空です</p>
                      <p className="mt-1 leading-relaxed">商品ページの型番一覧で<br />「＋仕入」を押して追加してください。</p>
                      <Link href="/inventory" onClick={() => setOpen(false)} className="mt-4 inline-block rounded-full border border-line px-4 py-2 font-bold text-ai hover:border-ai">在庫商品一覧へ</Link>
                    </div>
                  ) : (
                    <ul className="divide-y divide-line">
                      {lines.map((l, i) => {
                        const prev = last[lineKey(l.slug, l.model)];
                        const nowStock = received[lineKey(l.slug, l.model)] ?? l.stock;
                        return (
                          <li key={lineKey(l.slug, l.model)} className="px-5 py-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-num text-base font-bold">{l.model || "—"}</p>
                                <p className="truncate text-xs text-muted">{l.maker} ・ {l.name}</p>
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
                                  <p className="mb-1 text-[10px] font-bold text-muted">仕入単価（税抜）</p>
                                  <div className={`flex items-center rounded-lg border px-2 ${l.unitCost ? "border-line" : "border-amber-400 bg-amber-50/50"}`}>
                                    <span className="text-sm text-muted">¥</span>
                                    <input
                                      value={l.unitCost ? l.unitCost.toLocaleString("ja-JP") : ""}
                                      onChange={(e) => setLine(i, { unitCost: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                                      inputMode="numeric"
                                      placeholder="0"
                                      className="w-full bg-transparent px-1 py-2 text-right font-num text-sm font-bold outline-none"
                                    />
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <p className="mt-2 flex justify-between font-num text-sm"><span>{l.qty} × {yen(l.unitCost || 0)}</span><b>{yen(l.qty * (l.unitCost || 0))}</b></p>
                            )}
                            <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-[11px] text-muted">
                              <span>
                                現在庫 <b className="font-num text-ink">{nowStock ?? "—"}</b>
                                {nowStock !== undefined && <> → 入庫後 <b className="font-num text-emerald-700">{nowStock + l.qty}</b></>}
                              </span>
                              {prev && <span>前回 {yen(prev.cost)}（{prev.supplier}・{prev.date.slice(5).replace("-", "/")}）</span>}
                            </div>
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
                          <span className="mb-1 block text-[10px] font-bold text-muted">仕入先 *</span>
                          <input list="shiire-suppliers" value={draft.supplier} onChange={(e) => setDraft({ ...draft, supplier: e.target.value })} placeholder="選択または入力"
                            className="w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-ai" />
                          <datalist id="shiire-suppliers">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="mb-1 block text-[10px] font-bold text-muted">納品日 *</span>
                            <input type="date" value={draft.deliveredOn} onChange={(e) => setDraft({ ...draft, deliveredOn: e.target.value })}
                              className="w-full rounded-lg border border-line bg-white px-2 py-2 font-num outline-none focus:border-ai" />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[10px] font-bold text-muted">納品書番号</span>
                            <input value={draft.slipNo} onChange={(e) => setDraft({ ...draft, slipNo: e.target.value })} placeholder="任意"
                              className="w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-ai" />
                          </label>
                        </div>
                        <input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="備考（任意）"
                          className="w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-ai" />
                      </div>
                    ) : (
                      <dl className="space-y-1 text-sm">
                        <div className="flex justify-between"><dt className="text-muted">仕入先</dt><dd className="font-bold">{draft.supplier}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted">納品日</dt><dd className="font-num">{draft.deliveredOn}</dd></div>
                        {draft.slipNo && <div className="flex justify-between"><dt className="text-muted">納品書番号</dt><dd>{draft.slipNo}</dd></div>}
                        {draft.note && <div className="flex justify-between gap-4"><dt className="text-muted">備考</dt><dd className="truncate">{draft.note}</dd></div>}
                        <div className="flex justify-between"><dt className="text-muted">担当</dt><dd>{me.name}</dd></div>
                      </dl>
                    )}

                    <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
                      <span className="text-xs text-muted">{lines.length}品目 ・ {count}点</span>
                      <span className="text-right"><span className="block text-[10px] text-muted">仕入金額（税抜）</span><b className="font-num text-xl">{yen(total)}</b></span>
                    </div>
                    {step === "edit" && missingCost && <p className="mt-2 text-[11px] text-amber-700">※ 単価が未入力の行があります（¥0で登録されます）</p>}
                    {error && <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-kohaku">{error}</p>}

                    {step === "edit" ? (
                      <button disabled={!canConfirm} onClick={() => setStep("confirm")}
                        className="mt-3 w-full rounded-full bg-ai py-3 text-sm font-bold text-white hover:bg-ai-deep disabled:cursor-not-allowed disabled:opacity-40">
                        内容を確認する
                      </button>
                    ) : (
                      <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
                        <button onClick={() => setStep("edit")} disabled={busy} className="rounded-full border border-line bg-white px-5 py-3 text-sm font-bold hover:border-ai">戻る</button>
                        <button onClick={submit} disabled={busy} className="rounded-full bg-kohaku py-3 text-sm font-bold text-white hover:bg-kohaku-dark disabled:opacity-60">
                          {busy ? "処理中…" : "入庫を確定する（在庫に反映）"}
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
    </ShiireCtx.Provider>
  );
}

/** 「＋仕入」 button next to a model; renders nothing for the public. */
export function AddToShiire({ slug, model, name, maker, stock, size = "sm" }: AddInput & { size?: "sm" | "lg" }) {
  const { me, add, qtyOf, received } = useShiire();
  if (!me) return null;
  const inCart = qtyOf(slug, model);
  const after = received[lineKey(slug, model)];
  const current = after ?? stock;
  const big = size === "lg";
  return (
    <span className={`inline-flex items-center gap-2 ${big ? "" : "shrink-0 pr-3"}`}>
      {after !== undefined && !big && <span className="font-num text-[11px] font-bold text-emerald-700">在庫 {after}</span>}
      <button
        type="button"
        onClick={() => add({ slug, model, name, maker, stock: current })}
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full font-bold transition ${
          inCart ? "bg-emerald-600 text-white hover:bg-emerald-700" : big ? "bg-kohaku text-white hover:bg-kohaku-dark" : "bg-ai-deep text-white hover:bg-ai"
        } ${big ? "h-9 px-4 text-sm" : "px-2.5 py-1 text-[11px]"}`}
      >
        <Icon name={inCart ? "check" : "plus"} className={big ? "h-4 w-4" : "h-3 w-3"} />
        {inCart ? `カート ${inCart}` : big ? "仕入カートに追加" : "仕入"}
      </button>
    </span>
  );
}
