"use client";

// 報告書・ファイル (VS Navi) as a folder tree:
//   ファイル ─ 日報 ─ <社員> ─ 日報・週報・出張報告・訪問報告
//          └ 会議議事録 / 売上まとめ / メーカーカタログ / … (shared files, + 新規フォルダ)
// URL: ?path=日報 | ?path=日報/m8 | ?path=<folder>   (?new=1 opens my 日報 with the form)

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { memberById, members } from "@/lib/portal/data";
import { Avatar, FileBadge, Icon } from "@/components/portal/ui";
import { useMe } from "@/components/portal/me";
import { todayJst } from "@/lib/kessai/types";
import { fmtSize, KINDS, kindStyle, NIPPOU, SERVER_UPLOAD_MAX, type Bunsho, type BunshoDoc, type Kind, type Nippou } from "@/lib/bunsho/types";

export default function ReportsPage() {
  return <Suspense><Explorer /></Suspense>;
}

const WD = ["日", "月", "火", "水", "木", "金", "土"];
const dayLabel = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}（${WD[new Date(`${d}T00:00:00Z`).getUTCDay()]}）`;
const jst = (iso: string) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
const ymd = (iso: string) => jst(iso).slice(0, 10);
const unreadFor = (r: Nippou, meId: string) => r.author !== meId && !r.readBy.includes(meId);

async function api<T = unknown>(payload: object): Promise<T> {
  const r = await fetch("/api/portal/bunsho", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d as T;
}

function Explorer() {
  const params = useSearchParams();
  const router = useRouter();
  const me = useMe();
  const wantNew = params.get("new") === "1";
  const path = wantNew ? `${NIPPOU}/${me.id}` : params.get("path") || "";
  const [top, sub] = path.split("/");
  const [doc, setDoc] = useState<BunshoDoc | null>(null);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    fetch("/api/portal/bunsho", { cache: "no-store" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || r.statusText); setDoc(d); setErr(""); })
      .catch((e) => setErr(e.message));
  }, [tick]);

  const go = (p: string) => router.push(p ? `/portal/reports?path=${encodeURIComponent(p)}` : "/portal/reports");
  const crumbs: [string, string][] = [["ファイル", ""]];
  if (top) crumbs.push([top, top]);
  if (top === NIPPOU && sub) crumbs.push([memberById(sub)?.name || sub, path]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <p className="text-xs font-bold tracking-[0.2em] text-muted">VS NAVI</p>
        <h1 className="text-2xl font-black">報告書・ファイル</h1>
        <nav className="mt-2 flex flex-wrap items-center gap-1 text-sm">
          {crumbs.map(([label, p], i) => (
            <span key={p || "root"} className="flex items-center gap-1">
              {i > 0 && <span className="text-muted">›</span>}
              {i === crumbs.length - 1
                ? <span className="inline-flex items-center gap-1 font-bold">{i === 0 && <Icon name="folder" className="h-4 w-4" />}{label}</span>
                : <button onClick={() => go(p)} className="inline-flex items-center gap-1 text-ai hover:underline">{i === 0 && <Icon name="folder" className="h-4 w-4" />}{label}</button>}
            </span>
          ))}
        </nav>
      </div>

      {err ? <p className="rounded-2xl border border-line bg-white py-10 text-center text-sm text-kohaku">{err}</p>
        : !doc ? <p className="rounded-2xl border border-line bg-white py-10 text-center text-sm text-muted">読み込み中…</p>
        : !top ? <Root doc={doc} meId={me.id} go={go} reload={reload} />
        : top === NIPPOU && !sub ? <NippouRoot doc={doc} meId={me.id} go={go} />
        : top === NIPPOU ? <PersonFolder key={sub} doc={doc} memberId={sub} startWriting={wantNew} reload={reload} />
        : doc.folders.includes(top) ? <FileFolder key={top} doc={doc} folder={top} reload={reload} go={go} />
        : <p className="rounded-2xl border border-line bg-white py-10 text-center text-sm text-muted">フォルダが見つかりません</p>}
    </div>
  );
}

/* ------------------------------------------------------------ root: 日報 + shared folders */
function Root({ doc, meId, go, reload }: { doc: BunshoDoc; meId: string; go: (p: string) => void; reload: () => void }) {
  const unread = doc.reports.filter((r) => unreadFor(r, meId)).length;
  const today = todayJst();
  const todayCount = new Set(doc.reports.filter((r) => r.date === today && r.kind === "日報").map((r) => r.author)).size;
  const [busy, setBusy] = useState(false);

  async function newFolder() {
    const name = window.prompt("新しいフォルダ名");
    if (!name?.trim()) return;
    setBusy(true);
    try { await api({ action: "folder", name }); reload(); } catch (e) { alert((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <button onClick={() => go(NIPPOU)} className="flex w-full items-center gap-5 rounded-2xl border-2 border-ai/30 bg-white p-5 text-left transition hover:border-ai hover:shadow-md">
        <span className="grid h-14 w-14 place-items-center rounded-xl bg-blue-50 text-ai"><Icon name="folder" className="h-8 w-8" /></span>
        <div className="flex-1">
          <p className="text-lg font-black">日報</p>
          <p className="text-sm text-muted">社員ごとのフォルダ（{members.length}名）・日報／週報／出張報告／訪問報告</p>
        </div>
        <div className="text-right text-sm">
          <p>本日の日報 <b className="font-num">{todayCount}</b>/{members.length}</p>
          {unread > 0 && <p className="mt-1 inline-block rounded-full bg-kohaku px-2.5 py-0.5 text-xs font-bold text-white">未読 {unread}</p>}
        </div>
      </button>

      <div>
        <p className="mb-2 text-xs font-bold text-muted">共有フォルダ</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {doc.folders.map((f) => {
            const list = doc.files.filter((x) => x.folder === f);
            const last = list.reduce((m, x) => (x.at > m ? x.at : m), "");
            return (
              <button key={f} onClick={() => go(f)} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-ai hover:shadow-sm">
                <Icon name="folder" className="h-8 w-8 shrink-0 text-amber-500" />
                <div className="min-w-0">
                  <p className="truncate font-bold">{f}</p>
                  <p className="font-num text-[11px] text-muted">{list.length}件{last && `・${ymd(last).slice(5).replace("-", "/")} 更新`}</p>
                </div>
              </button>
            );
          })}
          <button disabled={busy} onClick={newFolder} className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line p-4 text-sm font-bold text-muted hover:border-ai hover:text-ai disabled:opacity-50">
            <Icon name="plus" className="h-4 w-4" />新規フォルダ
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ 日報: one folder per employee */
function NippouRoot({ doc, meId, go }: { doc: BunshoDoc; meId: string; go: (p: string) => void }) {
  const today = todayJst();
  const depts = [...new Set(members.map((m) => m.dept))];
  const done = members.filter((m) => doc.reports.some((r) => r.author === m.id && r.date === today && r.kind === "日報")).length;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">本日（{dayLabel(today)}）の日報：<b className="text-ink">{done}</b> / {members.length}名</p>
        <Link href="/portal/reports?new=1" className="inline-flex items-center gap-2 rounded-full bg-kohaku px-5 py-2 text-sm font-bold text-white hover:bg-kohaku-dark"><Icon name="plus" className="h-4 w-4" />日報を書く</Link>
      </div>
      {depts.map((d) => (
        <div key={d}>
          <p className="mb-2 text-xs font-bold text-muted">{d}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {members.filter((m) => m.dept === d).map((m) => {
              const mine = doc.reports.filter((r) => r.author === m.id);
              const last = mine.reduce((x, r) => (r.date > x ? r.date : x), "");
              const unread = mine.filter((r) => unreadFor(r, meId)).length;
              const wroteToday = mine.some((r) => r.date === today && r.kind === "日報");
              return (
                <button key={m.id} onClick={() => go(`${NIPPOU}/${m.id}`)} className={`flex items-center gap-3 rounded-2xl border bg-white p-4 text-left transition hover:border-ai hover:shadow-sm ${m.id === meId ? "border-ai/40" : "border-line"}`}>
                  <span className="relative shrink-0">
                    <Icon name="folder" className="h-10 w-10 text-amber-400" />
                    <span className="absolute -bottom-1 -right-1"><Avatar member={m} size="h-6 w-6" /></span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{m.name}{m.id === meId && <span className="ml-1.5 text-[10px] font-bold text-ai">（自分）</span>}</p>
                    <p className="font-num text-[11px] text-muted">{mine.length}件{last && `・最新 ${last.slice(5).replace("-", "/")}`}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {unread > 0 && <span className="rounded-full bg-kohaku px-2 py-0.5 text-[10px] font-bold text-white">未読 {unread}</span>}
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${wroteToday ? "bg-emerald-50 text-emerald-700" : "bg-steel text-muted"}`}>{wroteToday ? "本日提出" : "本日未提出"}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ one employee's folder */
function PersonFolder({ doc, memberId, startWriting, reload }: { doc: BunshoDoc; memberId: string; startWriting: boolean; reload: () => void }) {
  const me = useMe();
  const owner = memberById(memberId);
  const isMe = memberId === me.id;
  const [kind, setKind] = useState<Kind | "すべて">("すべて");
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<Nippou> | null>(isMe && startWriting ? { date: todayJst(), kind: "日報", title: "", body: "" } : null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => doc.reports.filter((r) => r.author === memberId && (kind === "すべて" || r.kind === kind))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [doc, memberId, kind]);
  const months = useMemo(() => [...new Set(list.map((r) => r.date.slice(0, 7)))], [list]);

  if (!owner) return <p className="rounded-2xl border border-line bg-white py-10 text-center text-sm text-muted">社員が見つかりません</p>;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try { await fn(); reload(); return true; } catch (e) { alert((e as Error).message); return false; } finally { setBusy(false); }
  }
  function open(r: Nippou) {
    const next = openId === r.id ? null : r.id;
    setOpenId(next); setComment("");
    if (next && unreadFor(r, me.id)) api({ action: "read", id: r.id }).then(reload).catch(() => undefined);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4">
        <Avatar member={owner} size="h-11 w-11" />
        <div className="mr-auto">
          <p className="text-lg font-black">{owner.name} の報告書</p>
          <p className="text-xs text-muted">{owner.dept}{owner.role && `・${owner.role}`}</p>
        </div>
        {isMe && !editing && (
          <button onClick={() => setEditing({ date: todayJst(), kind: "日報", title: "", body: "" })} className="inline-flex items-center gap-2 rounded-full bg-kohaku px-5 py-2 text-sm font-bold text-white hover:bg-kohaku-dark"><Icon name="plus" className="h-4 w-4" />日報を書く</button>
        )}
      </div>

      {editing && (
        <form onSubmit={async (e) => { e.preventDefault(); if (await run(() => api({ action: "report", ...editing }))) setEditing(null); }}
          className="rounded-2xl border-2 border-ai/30 bg-white p-5 shadow-lg">
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={editing.date || ""} onChange={(e) => setEditing({ ...editing, date: e.target.value })} className="rounded-lg border border-line px-3 py-1.5 font-num text-sm outline-none focus:border-ai" />
            <div className="ml-auto flex flex-wrap gap-1.5">
              {KINDS.map((k) => (
                <button type="button" key={k} onClick={() => setEditing({ ...editing, kind: k })} className={`rounded-full px-3 py-1 text-xs font-bold ${editing.kind === k ? kindStyle[k] : "bg-steel text-muted"}`}>{k}</button>
              ))}
            </div>
          </div>
          <input autoFocus value={editing.title || ""} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="タイトル（例: 海外案件 見積送付）"
            className="mt-4 w-full border-b border-line pb-2 text-lg font-bold outline-none focus:border-ai" />
          <textarea value={editing.body || ""} onChange={(e) => setEditing({ ...editing, body: e.target.value })} rows={8}
            placeholder={"■ 本日の業務\n■ 成果・進捗\n■ 課題・明日の予定"} className="mt-3 w-full resize-y text-sm leading-relaxed outline-none" />
          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <button type="button" onClick={() => setEditing(null)} className="rounded-full px-4 py-2 text-sm text-muted hover:bg-steel">キャンセル</button>
            <button disabled={busy || !editing.title?.trim()} className="rounded-full bg-ai px-5 py-2 text-sm font-bold text-white hover:bg-ai-deep disabled:opacity-50">{editing.id ? "更新する" : "提出する"}</button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(["すべて", ...KINDS] as const).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${kind === k ? "border-ai bg-ai text-white" : "border-line bg-white text-muted hover:border-ai"}`}>
            {k}<span className="ml-1 font-num opacity-70">{doc.reports.filter((r) => r.author === memberId && (k === "すべて" || r.kind === k)).length}</span>
          </button>
        ))}
      </div>

      {list.length === 0 && <p className="rounded-2xl border border-line bg-white py-10 text-center text-sm text-muted">報告書はまだありません</p>}
      {months.map((mo) => (
        <div key={mo}>
          <p className="mb-2 flex items-center gap-2 text-xs font-bold text-muted"><Icon name="folder" className="h-3.5 w-3.5 text-amber-500" />{mo.slice(0, 4)}年{Number(mo.slice(5))}月</p>
          <ul className="overflow-hidden rounded-2xl border border-line bg-white">
            {list.filter((r) => r.date.startsWith(mo)).map((r) => {
              const isOpen = openId === r.id;
              const unread = unreadFor(r, me.id);
              return (
                <li key={r.id} className="border-b border-line last:border-0">
                  <button onClick={() => open(r)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-steel/60">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${unread ? "bg-kohaku" : "bg-transparent"}`} />
                    <span className="w-20 shrink-0 font-num text-sm">{dayLabel(r.date)}</span>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${kindStyle[r.kind]}`}>{r.kind}</span>
                    <span className={`min-w-0 flex-1 truncate ${unread ? "font-bold" : "font-medium"}`}>{r.title}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted"><Icon name="comment" className="h-4 w-4" />{r.comments.length}</span>
                  </button>
                  {isOpen && (
                    <div className="space-y-3 bg-steel/40 px-5 py-4 sm:pl-[8.5rem]">
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{r.body || <span className="text-muted">（本文なし）</span>}</p>
                      <p className="text-[11px] text-muted">提出 {jst(r.createdAt)}{r.updatedAt && `・更新 ${jst(r.updatedAt)}`}・既読 {r.readBy.length}名</p>
                      {r.comments.length > 0 && (
                        <ul className="space-y-2">
                          {r.comments.map((c, i) => {
                            const m = memberById(c.by);
                            return (
                              <li key={i} className="flex gap-2 text-sm">
                                {m && <Avatar member={m} size="h-6 w-6" />}
                                <div className="rounded-xl bg-white px-3 py-1.5"><b className="text-xs">{c.name}</b><span className="ml-2 font-num text-[10px] text-muted">{jst(c.at).slice(5)}</span><p className="whitespace-pre-wrap">{c.text}</p></div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (comment.trim() && await run(() => api({ action: "comment", id: r.id, text: comment }))) setComment(""); }}>
                        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="コメントを入力…" className="flex-1 rounded-full border border-line bg-white px-4 py-2 text-sm outline-none focus:border-ai" />
                        <button disabled={busy || !comment.trim()} className="rounded-full bg-ai px-4 text-sm font-bold text-white disabled:opacity-50">送信</button>
                      </form>
                      {r.author === me.id && (
                        <div className="flex gap-2">
                          <button onClick={() => { setEditing(r); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-full border border-line bg-white px-3 py-1 text-xs font-bold hover:border-ai">編集</button>
                          <button onClick={() => { if (window.confirm(`「${r.title}」を削除しますか？`)) run(() => api({ action: "delete-report", id: r.id })); }} className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 text-xs font-bold text-red-700 hover:border-red-400"><Icon name="trash" className="h-3.5 w-3.5" />削除</button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ shared file folder */
const postJson = async (body: unknown) => {
  const r = await fetch("/api/portal/bunsho/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d;
};
const postForm = async (fd: FormData) => {
  const r = await fetch("/api/portal/bunsho/upload", { method: "POST", body: fd });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d;
};

// ≤4MB: one request. Bigger: 4MB chunks through our server, joined in R2 at the end (no bucket CORS needed).
async function uploadOne(file: File, folder: string, progress: (pct: number) => void) {
  let key: string;
  if (file.size <= SERVER_UPLOAD_MAX) {
    const fd = new FormData();
    fd.append("file", file);
    key = (await postForm(fd)).key;
  } else {
    const { id, key: k, chunkSize } = await postJson({ action: "start", name: file.name, size: file.size });
    const count = Math.ceil(file.size / chunkSize);
    try {
      let done = 0, next = 0;
      const worker = async () => {
        while (next < count) {
          const i = next++;
          const fd = new FormData();
          fd.append("id", id);
          fd.append("index", String(i));
          fd.append("chunk", file.slice(i * chunkSize, (i + 1) * chunkSize));
          await postForm(fd);
          progress(Math.round((++done / count) * 90));
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      progress(95);
      key = (await postJson({ action: "finish", id, key: k, count, type: file.type })).key;
    } catch (e) {
      await postJson({ action: "abort", id, count }).catch(() => undefined);
      throw new Error(`${file.name}：${(e as Error).message}`);
    }
  }
  await api({ action: "file", folder, name: file.name, size: file.size, type: file.type, key });
}

function FileFolder({ doc, folder, reload, go }: { doc: BunshoDoc; folder: string; reload: () => void; go: (p: string) => void }) {
  const me = useMe();
  const [busy, setBusy] = useState("");
  const [q, setQ] = useState("");
  const [drag, setDrag] = useState(false);
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const [view, setView] = useState<Bunsho | null>(null);
  const all = doc.files.filter((f) => f.folder === folder);
  const list = all.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.at.localeCompare(a.at));

  async function upload(fs: File[]) {
    if (!fs.length || busy) return;
    const errors: string[] = [];
    for (const [i, f] of fs.entries()) {
      const label = `アップロード中… ${fs.length > 1 ? `${i + 1}/${fs.length} ` : ""}${f.name}`;
      setBusy(label);
      try { await uploadOne(f, folder, (pct) => setBusy(`${label}（${pct}%）`)); } catch (e) { errors.push((e as Error).message); }
    }
    setBusy(""); reload();
    if (errors.length) alert(errors.join("\n"));
  }
  async function addLink(e: FormEvent) {
    e.preventDefault();
    if (!link || busy) return;
    setBusy("リンクを追加中…");
    try { await api({ action: "link", folder, name: link.name, url: link.url.trim() }); setLink(null); reload(); }
    catch (err) { alert((err as Error).message); }
    finally { setBusy(""); }
  }
  async function del(f: Bunsho) {
    if (!window.confirm(`「${f.name}」を削除しますか？（元に戻せません）`)) return;
    try { await api({ action: "delete-file", id: f.id }); setView(null); reload(); } catch (e) { alert((e as Error).message); }
  }
  async function delFolder() {
    if (!window.confirm(`フォルダ「${folder}」を削除しますか？`)) return;
    try { await api({ action: "delete-folder", name: folder }); go(""); reload(); } catch (e) { alert((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(Array.from(e.dataTransfer.files)); }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-white py-8 text-sm transition ${drag ? "border-ai text-ai" : "border-line text-muted hover:border-ai hover:text-ai"}`}>
        <Icon name="upload" className="h-7 w-7" />
        {busy || <>ここにファイルをドロップ、またはクリックして「{folder}」にアップロード</>}
        <input type="file" multiple className="hidden" disabled={!!busy} onChange={(e) => { upload(Array.from(e.target.files || [])); e.target.value = ""; }} />
      </label>

      <div className="flex items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ファイル名で検索" className="w-64 rounded-full border border-line bg-white px-4 py-2 text-sm outline-none focus:border-ai" />
        <span className="font-num text-xs text-muted">{all.length}件</span>
        <button onClick={() => setLink(link ? null : { name: "", url: "" })} className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold hover:border-ai hover:text-ai">＋ リンク追加</button>
        {all.length === 0 && <button onClick={delFolder} className="ml-auto inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:border-red-400"><Icon name="trash" className="h-3.5 w-3.5" />フォルダを削除</button>}
      </div>

      {link && (
        <form onSubmit={addLink} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4">
          <label className="text-xs font-bold text-muted">名前
            <input required autoFocus value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} placeholder="例：KITO 総合カタログ（Web）" className="mt-1 block w-64 rounded-lg border border-line px-3 py-2 text-sm font-normal text-ink outline-none focus:border-ai" />
          </label>
          <label className="min-w-[260px] flex-1 text-xs font-bold text-muted">URL
            <input required type="url" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} placeholder="https://…" className="mt-1 block w-full rounded-lg border border-line px-3 py-2 font-num text-sm font-normal text-ink outline-none focus:border-ai" />
          </label>
          <button disabled={!!busy} className="rounded-full bg-ai px-5 py-2 text-sm font-bold text-white hover:bg-ai-deep disabled:opacity-50">追加</button>
          <button type="button" onClick={() => setLink(null)} className="rounded-full px-3 py-2 text-sm text-muted hover:text-ink">キャンセル</button>
          <p className="w-full text-[11px] text-muted">メーカーのWebカタログなど、ファイルを保存せずにリンクだけ登録できます（容量を使いません）。</p>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-steel/60 text-left text-[11px] text-muted">
            <tr><th className="px-5 py-2.5 font-bold">ファイル名</th><th className="font-bold">更新者</th><th className="font-bold">更新日</th><th className="text-right font-bold">サイズ</th><th className="px-5" /></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-muted">{all.length ? "該当するファイルはありません" : "ファイルはまだありません"}</td></tr>}
            {list.map((f) => (
              <tr key={f.id} className="hover:bg-steel/60">
                <td className="px-5 py-2.5">
                  <div className="flex items-center gap-3">
                    <FileBadge name={f.url ? "web.url" : f.name} />
                    {f.url ? <a href={f.url} target="_blank" rel="noreferrer" className="font-medium hover:text-ai hover:underline">{f.name}</a>
                      : <button onClick={() => setView(f)} className="text-left font-medium hover:text-ai hover:underline">{f.name}</button>}
                    {f.url && <span className="rounded bg-ai/10 px-1.5 text-[10px] font-bold text-ai">リンク</span>}
                    {!f.key && !f.url && <span className="rounded bg-steel px-1.5 text-[10px] text-muted">デモ</span>}
                  </div>
                </td>
                <td className="text-xs">{f.byName}</td>
                <td className="font-num text-xs text-muted">{ymd(f.at).replaceAll("-", "/")}</td>
                <td className="text-right font-num text-xs text-muted">{f.url ? "—" : fmtSize(f.size)}</td>
                <td className="px-5 text-right">
                  <div className="inline-flex gap-1">
                    {!f.url && <button onClick={() => setView(f)} title="表示" className="rounded-full px-2 py-1 text-xs font-bold text-muted hover:bg-steel hover:text-ai">表示</button>}
                    {f.key && <a href={`/api/portal/bunsho/file?id=${f.id}`} title="ダウンロード" className="rounded-full p-1.5 text-muted hover:bg-steel hover:text-ai"><Icon name="upload" className="h-4 w-4 rotate-180" /></a>}
                    {f.by === me.id && <button onClick={() => del(f)} title="削除" className="rounded-full p-1.5 text-muted hover:bg-red-50 hover:text-red-700"><Icon name="trash" className="h-4 w-4" /></button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view && <FileViewer f={view} canDelete={view.by === me.id} onDelete={() => del(view)} onClose={() => setView(null)} />}
    </div>
  );
}

const ext = (name: string) => name.split(".").pop()?.toLowerCase() || "";
const IMG = ["png", "jpg", "jpeg", "gif", "webp", "bmp"];
const FRAME = ["pdf", "txt", "csv"];
const VIDEO = ["mp4", "webm"];
const AUDIO = ["mp3", "wav"];

/** Opens an uploaded file inside the portal: PDF / images / text / video shown inline, other types offer download. */
function FileViewer({ f, canDelete, onDelete, onClose }: { f: Bunsho; canDelete: boolean; onDelete: () => void; onClose: () => void }) {
  const e = ext(f.name);
  const src = `/api/portal/bunsho/file?id=${f.id}&view=1`;
  useEffect(() => {
    const k = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6" onClick={onClose}>
      <div className="flex h-full max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(ev) => ev.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <FileBadge name={f.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{f.name}</p>
            <p className="font-num text-[11px] text-muted">{fmtSize(f.size)}・{f.byName}・{jst(f.at).replaceAll("-", "/")}</p>
          </div>
          {f.key && <a href={src} target="_blank" rel="noreferrer" className="rounded-full border border-line px-3 py-1.5 text-xs font-bold hover:border-ai hover:text-ai">新しいタブで開く</a>}
          {f.key && <a href={`/api/portal/bunsho/file?id=${f.id}`} className="rounded-full bg-ai px-3 py-1.5 text-xs font-bold text-white hover:bg-ai-deep">ダウンロード</a>}
          {canDelete && <button onClick={onDelete} className="rounded-full border border-line px-3 py-1.5 text-xs font-bold text-red-700 hover:border-red-400">削除</button>}
          <button onClick={onClose} aria-label="閉じる" className="rounded-lg p-1 text-muted hover:bg-steel"><Icon name="x" className="h-5 w-5" /></button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-steel/60">
          {!f.key ? (
            <p className="p-8 text-center text-sm text-muted">これはデモ用のサンプル項目のため、実際のファイルはありません。<br />上の枠からアップロードしたファイルは、ここで内容を確認できます。</p>
          ) : IMG.includes(e) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={f.name} className="max-h-full max-w-full object-contain" />
          ) : FRAME.includes(e) ? (
            <iframe src={src} title={f.name} className="h-full w-full bg-white" />
          ) : VIDEO.includes(e) ? (
            <video src={src} controls className="max-h-full max-w-full" />
          ) : AUDIO.includes(e) ? (
            <audio src={src} controls />
          ) : (
            <div className="p-8 text-center text-sm text-muted">
              <p>この形式（{e ? `.${e}` : "不明"}）はブラウザで直接表示できません。</p>
              <p className="mt-1">ダウンロードして Excel / Word などで開いてください。</p>
              <a href={`/api/portal/bunsho/file?id=${f.id}`} className="mt-4 inline-block rounded-full bg-ai px-5 py-2 text-sm font-bold text-white hover:bg-ai-deep">ダウンロード</a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
