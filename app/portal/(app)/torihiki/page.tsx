"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/portal/ui";
import ItemPicker from "@/components/master/ItemPicker";
import { isCustomer, isSupplier, rid, type Contact, type Mitsumori, type Tanka, type Torihiki, type TorihikiKind } from "@/lib/master/types";

export default function Page() {
  return <Suspense><TorihikiPage /></Suspense>;
}

const KIND_STYLE: Record<TorihikiKind, string> = {
  得意先: "bg-emerald-100 text-emerald-800",
  仕入先: "bg-blue-100 text-blue-800",
  "得意先・仕入先": "bg-amber-100 text-amber-900",
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d as T;
}

function TorihikiPage() {
  const params = useSearchParams();
  const router = useRouter();
  const code = params.get("code");
  const [items, setItems] = useState<Torihiki[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"すべて" | "得意先" | "仕入先">("すべて");
  const [editing, setEditing] = useState<Partial<Torihiki> | null>(null);

  const load = useCallback(() => api<{ items: Torihiki[] }>("/api/portal/torihiki").then((d) => setItems(d.items)).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (items || [])
      .filter((t) => kind === "すべて" || (kind === "得意先" ? isCustomer(t) : isSupplier(t)))
      .filter((t) => !s || [t.code, t.name, t.kana || "", t.tel || "", ...t.contacts.flatMap((c) => [c.name, c.email || "", c.dept || ""])].some((x) => x.toLowerCase().includes(s)))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [items, q, kind]);

  const selected = items?.find((t) => t.code === code) || null;
  const select = (c: string | null) => { setEditing(null); router.replace(c ? `/portal/torihiki?code=${c}` : "/portal/torihiki", { scroll: false }); };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-muted">機工マスター</p>
          <h1 className="text-2xl font-black">取引先マスタ・得意先別単価</h1>
        </div>
        <button onClick={() => setEditing({ kind: "得意先", contacts: [{ id: rid(), name: "", main: true }] })}
          className="inline-flex items-center gap-2 rounded-full bg-ai px-5 py-2.5 text-sm font-bold text-white hover:bg-ai-deep">
          <Icon name="plus" className="h-4 w-4" />新規取引先
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <div className="overflow-hidden rounded-2xl border border-line bg-white lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <div className="space-y-2 border-b border-line p-3">
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="会社名・コード・担当者・メールで検索"
                className="w-full rounded-lg border border-line bg-steel py-2 pl-9 pr-3 text-sm outline-none focus:border-ai focus:bg-white" />
            </div>
            <div className="flex gap-1 rounded-lg bg-steel p-1">
              {(["すべて", "得意先", "仕入先"] as const).map((k) => (
                <button key={k} onClick={() => setKind(k)} className={`flex-1 rounded-md py-1.5 text-xs font-bold ${kind === k ? "bg-white shadow" : "text-muted"}`}>{k}</button>
              ))}
            </div>
          </div>
          {items === null ? <p className="p-6 text-center text-sm text-muted">{error || "読み込み中…"}</p> : (
            <ul className="divide-y divide-line">
              {shown.map((t) => {
                const main = t.contacts.find((c) => c.main) || t.contacts[0];
                return (
                  <li key={t.code}>
                    <button onClick={() => select(t.code)} className={`w-full px-4 py-3 text-left hover:bg-blue-50/60 ${selected?.code === t.code ? "bg-blue-50" : ""}`}>
                      <div className="flex items-center gap-2">
                        <span className="font-num text-xs text-muted">{t.code}</span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${KIND_STYLE[t.kind]}`}>{t.kind}</span>
                      </div>
                      <p className="mt-0.5 font-bold">{t.name}</p>
                      {main && <p className="truncate text-xs text-muted">{main.name}{main.email && ` ・ ${main.email}`}</p>}
                    </button>
                  </li>
                );
              })}
              {shown.length === 0 && <li className="p-6 text-center text-sm text-muted">該当なし</li>}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          {editing ? (
            <EditForm value={editing} onCancel={() => setEditing(null)}
              onSaved={(t) => { setEditing(null); load(); router.replace(`/portal/torihiki?code=${t.code}`, { scroll: false }); }}
              onDeleted={() => { setEditing(null); load(); select(null); }} />
          ) : selected ? (
            <Detail t={selected} onEdit={() => setEditing(structuredClone(selected))} />
          ) : (
            <div className="grid h-64 place-items-center rounded-2xl border border-dashed border-line bg-white text-sm text-muted">左の一覧から取引先を選んでください</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── detail ──────────────────────────────────────────────

function Detail({ t, onEdit }: { t: Torihiki; onEdit: () => void }) {
  const [quotes, setQuotes] = useState<Mitsumori[]>([]);
  useEffect(() => {
    api<{ items: Mitsumori[] }>("/api/portal/mitsumori").then((d) => setQuotes(d.items)).catch(() => {});
  }, []);
  const related = quotes.filter((m) => m.customerCode === t.code || m.lines.some((l) => l.supplierCode === t.code)).slice(0, 8);
  const rows: [string, React.ReactNode][] = [
    ["フリガナ", t.kana], ["住所", [t.zip, t.address].filter(Boolean).join(" ")], ["TEL", t.tel], ["FAX", t.fax],
    ["代表メール", t.email && <a href={`mailto:${t.email}`} className="text-ai hover:underline">{t.email}</a>],
    ["締日・支払", t.closing], ["自社担当", t.ourStaff], ["備考", t.note],
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-start gap-3 border-b border-line px-6 py-5">
          <div className="mr-auto">
            <div className="flex items-center gap-2">
              <span className="font-num text-sm text-muted">{t.code}</span>
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${KIND_STYLE[t.kind]}`}>{t.kind}</span>
            </div>
            <h2 className="mt-1 text-xl font-black">{t.name}</h2>
          </div>
          {isCustomer(t) && (
            <Link href={`/portal/mitsumori/new?customer=${t.code}`} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800">
              <Icon name="doc" className="h-4 w-4" />見積を作成
            </Link>
          )}
          <button onClick={onEdit} className="rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-ai">編集</button>
        </div>
        <dl className="grid gap-x-6 gap-y-2 px-6 py-4 text-sm sm:grid-cols-2">
          {rows.filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="flex gap-3"><dt className="w-20 shrink-0 text-xs font-bold text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>
          ))}
        </dl>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <h3 className="border-b border-line px-6 py-3 font-bold">担当者（{t.contacts.length}）</h3>
        <table className="w-full text-sm">
          <thead className="bg-steel/60 text-left text-[11px] text-muted">
            <tr><th className="px-6 py-2 font-bold">氏名</th><th className="px-3 font-bold">部署・役職</th><th className="px-3 font-bold">メール</th><th className="px-3 font-bold">電話</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {t.contacts.map((c) => (
              <tr key={c.id}>
                <td className="px-6 py-2.5 font-bold">{c.name}{c.main && <span className="ml-2 rounded bg-kohaku/15 px-1.5 py-0.5 text-[10px] text-kohaku-dark">主担当</span>}</td>
                <td className="px-3 text-muted">{[c.dept, c.title].filter(Boolean).join(" ")}</td>
                <td className="px-3">
                  {c.email ? (
                    <span className="inline-flex items-center gap-2">
                      <a href={`mailto:${c.email}`} className="text-ai hover:underline">{c.email}</a>
                      <button title="コピー" onClick={() => navigator.clipboard.writeText(c.email!)} className="text-muted hover:text-ink"><Icon name="copy" className="h-3.5 w-3.5" /></button>
                    </span>
                  ) : "—"}
                </td>
                <td className="px-3 font-num">{[c.tel, c.mobile].filter(Boolean).join(" / ") || "—"}</td>
              </tr>
            ))}
            {t.contacts.length === 0 && <tr><td colSpan={4} className="px-6 py-4 text-muted">担当者が登録されていません</td></tr>}
          </tbody>
        </table>
      </section>

      {isCustomer(t) && <TankaTable key={t.code} customer={t} />}

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <h3 className="border-b border-line px-6 py-3 font-bold">関連する見積</h3>
        {related.length === 0 ? <p className="px-6 py-4 text-sm text-muted">まだ見積はありません</p> : (
          <ul className="divide-y divide-line text-sm">
            {related.map((m) => (
              <li key={m.id}>
                <Link href={`/portal/mitsumori/${m.id}`} className="flex items-center gap-4 px-6 py-2.5 hover:bg-blue-50/60">
                  <span className="font-num font-bold text-ai">{m.id}</span>
                  <span className="flex-1 truncate">{m.subject}{m.customerCode !== t.code && <span className="text-muted">（{m.customerName}）</span>}</span>
                  <span className="rounded bg-steel px-2 py-0.5 text-xs">{m.status}</span>
                  <span className="font-num text-xs text-muted">{m.date}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ── 得意先別単価 ────────────────────────────────────────

function TankaTable({ customer }: { customer: Torihiki }) {
  const [items, setItems] = useState<Tanka[] | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => api<{ items: Tanka[] }>(`/api/portal/tanka?customer=${customer.code}`).then((d) => setItems(d.items)).catch((e) => setMsg(e.message)), [customer.code]);
  useEffect(() => { load(); }, [load]);

  const save = async (t: Partial<Tanka>) => {
    setMsg("");
    try { await api("/api/portal/tanka", { method: "POST", body: JSON.stringify({ ...t, customerCode: customer.code }) }); await load(); }
    catch (e) { setMsg((e as Error).message); }
  };
  const del = async (t: Tanka) => {
    if (!confirm(`${t.model} の単価を削除しますか？`)) return;
    await api(`/api/portal/tanka?id=${t.id}`, { method: "DELETE" }).catch((e) => setMsg(e.message));
    load();
  };

  const s = q.trim().toLowerCase();
  const shown = (items || []).filter((t) => !s || [t.model, t.name, t.maker].some((x) => x.toLowerCase().includes(s))).sort((a, b) => a.model.localeCompare(b.model));

  return (
    <section className="rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-3">
        <h3 className="mr-auto font-bold">得意先別単価（{items?.length ?? "…"}品目）</h3>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="絞り込み" className="w-40 rounded-lg border border-line bg-steel px-3 py-1.5 text-sm outline-none focus:border-ai focus:bg-white" />
      </div>
      <div className="border-b border-line bg-steel/40 px-6 py-3">
        <ItemPicker placeholder="品番・品名で検索して単価を追加" onPick={(it) => save({ slug: it.slug, model: it.model, name: it.name, maker: it.maker, price: 0 })} />
      </div>
      {msg && <p className="px-6 py-2 text-sm text-kohaku">{msg}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-[11px] text-muted">
            <tr><th className="px-6 py-2 font-bold">品番</th><th className="px-3 font-bold">品名</th><th className="px-3 font-bold">メーカー</th><th className="px-3 text-right font-bold">単価（税抜）</th><th className="px-3 font-bold">適用日</th><th className="px-3 font-bold">更新</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((t) => (
              <tr key={t.id} className={t.price === 0 ? "bg-amber-50" : ""}>
                <td className="px-6 py-2 font-num font-bold text-ai">{t.model}</td>
                <td className="px-3">
                  <input defaultValue={t.name} onBlur={(e) => e.target.value !== t.name && save({ ...t, name: e.target.value })}
                    placeholder="品名" className="w-full rounded border border-transparent px-1 py-0.5 hover:border-line focus:border-ai focus:outline-none" />
                </td>
                <td className="px-3 text-muted">{t.maker}</td>
                <td className="px-3 text-right">
                  <input type="number" min={0} defaultValue={t.price || ""} placeholder="未設定"
                    onBlur={(e) => { const v = Number(e.target.value); if (e.target.value !== "" && v !== t.price) save({ ...t, price: v }); }}
                    className="w-28 rounded border border-line px-2 py-1 text-right font-num focus:border-ai focus:outline-none" />
                </td>
                <td className="px-3">
                  <input type="date" defaultValue={t.validFrom} onBlur={(e) => e.target.value && e.target.value !== t.validFrom && save({ ...t, validFrom: e.target.value })}
                    className="rounded border border-transparent px-1 py-0.5 font-num text-xs hover:border-line focus:border-ai focus:outline-none" />
                </td>
                <td className="px-3 text-xs text-muted">{t.updatedBy}<br /><span className="font-num">{t.updatedAt.slice(0, 10)}</span></td>
                <td className="px-3"><button onClick={() => del(t)} title="削除" className="text-muted hover:text-kohaku"><Icon name="trash" className="h-4 w-4" /></button></td>
              </tr>
            ))}
            {items && shown.length === 0 && <tr><td colSpan={7} className="px-6 py-6 text-center text-muted">単価が登録されていません。上の検索から品目を追加してください。</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="px-6 py-2 text-[11px] text-muted">ここで登録した単価は、この得意先の見積・販売カートで自動的に使われます。</p>
    </section>
  );
}

// ── edit form ───────────────────────────────────────────

function EditForm({ value, onCancel, onSaved, onDeleted }: { value: Partial<Torihiki>; onCancel: () => void; onSaved: (t: Torihiki) => void; onDeleted: () => void }) {
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (k: keyof Torihiki, x: string) => setV((p) => ({ ...p, [k]: x }));
  const setC = (i: number, patch: Partial<Contact>) => setV((p) => ({ ...p, contacts: p.contacts!.map((c, j) => (j === i ? { ...c, ...patch } : patch.main ? { ...c, main: false } : c)) }));

  const submit = async () => {
    setBusy(true); setMsg("");
    try { onSaved((await api<{ item: Torihiki }>("/api/portal/torihiki", { method: "POST", body: JSON.stringify(v) })).item); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!confirm(`${v.name} を削除しますか？（元に戻せません）`)) return;
    try { await api(`/api/portal/torihiki?code=${v.code}`, { method: "DELETE" }); onDeleted(); } catch (e) { setMsg((e as Error).message); }
  };

  const field = (k: keyof Torihiki, label: string, cls = "") => (
    <label className={`block text-xs font-bold text-muted ${cls}`}>{label}
      <input value={(v[k] as string) || ""} onChange={(e) => set(k, e.target.value)}
        className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal text-ink outline-none focus:border-ai" />
    </label>
  );

  return (
    <section className="rounded-2xl border border-line bg-white">
      <div className="flex items-center gap-3 border-b border-line px-6 py-4">
        <h2 className="mr-auto text-lg font-black">{v.code ? `${v.code} を編集` : "新規取引先"}</h2>
        {v.code && <button onClick={remove} className="text-sm text-muted hover:text-kohaku">削除</button>}
      </div>
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <label className="block text-xs font-bold text-muted">区分
          <select value={v.kind} onChange={(e) => set("kind", e.target.value)} className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal text-ink">
            {(["得意先", "仕入先", "得意先・仕入先"] as const).map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        {field("name", "会社名 *")}
        {field("kana", "フリガナ")}
        {field("zip", "郵便番号")}
        {field("address", "住所", "sm:col-span-2")}
        {field("tel", "TEL")}
        {field("fax", "FAX")}
        {field("email", "代表メール")}
        {field("closing", "締日・支払条件")}
        {field("ourStaff", "自社担当")}
        <label className="block text-xs font-bold text-muted sm:col-span-2">備考
          <textarea value={v.note || ""} onChange={(e) => set("note", e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal text-ink outline-none focus:border-ai" />
        </label>
      </div>
      <div className="border-t border-line px-6 py-4">
        <div className="mb-2 flex items-center">
          <h3 className="mr-auto font-bold">担当者</h3>
          <button onClick={() => setV((p) => ({ ...p, contacts: [...(p.contacts || []), { id: rid(), name: "" }] }))} className="inline-flex items-center gap-1 text-sm font-bold text-ai"><Icon name="plus" className="h-4 w-4" />追加</button>
        </div>
        <div className="space-y-2">
          {(v.contacts || []).map((c, i) => (
            <div key={c.id} className="grid grid-cols-2 gap-2 rounded-lg bg-steel/60 p-2 sm:grid-cols-[1fr_1fr_0.7fr_1.4fr_1fr_auto_auto]">
              {([["name", "氏名"], ["dept", "部署"], ["title", "役職"], ["email", "メール"], ["tel", "電話"]] as const).map(([k, l]) => (
                <input key={k} value={c[k] || ""} placeholder={l} onChange={(e) => setC(i, { [k]: e.target.value })} className="rounded border border-line bg-white px-2 py-1.5 text-sm outline-none focus:border-ai" />
              ))}
              <label className="flex items-center gap-1 text-xs"><input type="radio" checked={!!c.main} onChange={() => setC(i, { main: true })} />主担当</label>
              <button onClick={() => setV((p) => ({ ...p, contacts: p.contacts!.filter((_, j) => j !== i) }))} className="text-muted hover:text-kohaku" title="削除"><Icon name="x" className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      </div>
      {msg && <p className="px-6 text-sm text-kohaku">{msg}</p>}
      <div className="flex justify-end gap-2 px-6 py-4">
        <button onClick={onCancel} className="rounded-full border border-line px-5 py-2 text-sm font-bold">キャンセル</button>
        <button onClick={submit} disabled={busy} className="rounded-full bg-ai px-6 py-2 text-sm font-bold text-white hover:bg-ai-deep disabled:opacity-50">{busy ? "保存中…" : "保存"}</button>
      </div>
    </section>
  );
}
