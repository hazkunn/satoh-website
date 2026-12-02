"use client";

import { useState } from "react";
import { memberById, posts as seed, tagStyle, type Post } from "@/lib/portal/data";
import { Avatar, Card, FileBadge, Icon } from "@/components/portal/ui";
import { useMe } from "@/components/portal/me";

const TAGS: Post["tag"][] = ["重要", "連絡", "お知らせ", "価格改定", "共有"];

export default function BoardPage() {
  const [posts, setPosts] = useState<Post[]>(seed);
  const [filter, setFilter] = useState<Post["tag"] | "すべて">("すべて");
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState({ title: "", body: "", tag: "連絡" as Post["tag"], file: "" });
  const [composing, setComposing] = useState(false);
  const me = useMe();

  const shown = posts
    .filter((p) => filter === "すべて" || p.tag === filter)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setPosts((ps) => [
      {
        id: `n${Date.now()}`, author: me.id, ago: "たった今", date: "今日", tag: draft.tag, title: draft.title, body: draft.body,
        file: draft.file ? { name: draft.file, size: "—" } : undefined, reads: 1, likes: 0,
      },
      ...ps,
    ]);
    setDraft({ title: "", body: "", tag: "連絡", file: "" });
    setComposing(false);
    setFilter("すべて");
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-muted">NI COLLABO</p>
            <h1 className="text-2xl font-black">掲示板</h1>
          </div>
          {!composing && (
            <button onClick={() => setComposing(true)} className="inline-flex items-center gap-2 rounded-full bg-kohaku px-5 py-2.5 text-sm font-bold text-white hover:bg-kohaku-dark">
              <Icon name="plus" className="h-4 w-4" />新規投稿
            </button>
          )}
        </div>

        {composing && (
          <form onSubmit={submit} className="rounded-2xl border-2 border-ai/30 bg-white p-5 shadow-lg">
            <div className="flex items-center gap-3">
              <Avatar member={me} size="h-10 w-10" />
              <div className="flex flex-wrap gap-1.5">
                {TAGS.map((t) => (
                  <button type="button" key={t} onClick={() => setDraft({ ...draft, tag: t })}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${draft.tag === t ? tagStyle[t] : "bg-steel text-muted hover:bg-line"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="件名"
              className="mt-4 w-full border-b border-line pb-2 text-lg font-bold outline-none focus:border-ai" />
            <textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={4} placeholder="本文を入力…"
              className="mt-3 w-full resize-none text-sm outline-none" />
            <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-line pt-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-steel">
                <Icon name="clip" className="h-4 w-4" />{draft.file || "ファイルを添付"}
                <input type="file" className="hidden" onChange={(e) => setDraft({ ...draft, file: e.target.files?.[0]?.name || "" })} />
              </label>
              <div className="ml-auto flex gap-2">
                <button type="button" onClick={() => setComposing(false)} className="rounded-full px-4 py-2 text-sm text-muted hover:bg-steel">キャンセル</button>
                <button className="rounded-full bg-ai px-5 py-2 text-sm font-bold text-white hover:bg-ai-deep disabled:opacity-50" disabled={!draft.title.trim()}>投稿する</button>
              </div>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-2">
          {(["すべて", ...TAGS] as const).map((t) => (
            <button key={t} onClick={() => setFilter(t)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${filter === t ? "border-ai bg-ai text-white" : "border-line bg-white text-muted hover:border-ai"}`}>
              {t}
              <span className="ml-1.5 font-num opacity-70">{t === "すべて" ? posts.length : posts.filter((p) => p.tag === t).length}</span>
            </button>
          ))}
        </div>

        <ul className="space-y-4">
          {shown.map((p) => {
            const a = memberById(p.author);
            const isLiked = liked[p.id];
            return (
              <li key={p.id} className={`rounded-2xl border bg-white p-5 transition hover:shadow-md ${p.pinned ? "border-kohaku/40 ring-1 ring-kohaku/20" : "border-line"}`}>
                <div className="flex items-start gap-3">
                  <Avatar member={a} size="h-11 w-11" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span className="text-sm font-bold text-ink">{a.name}</span>
                      <span>{a.dept}</span>
                      <span>·</span>
                      <span>{p.date}（{p.ago}）</span>
                      {p.pinned && <span className="inline-flex items-center gap-1 font-bold text-kohaku"><Icon name="pin" className="h-3.5 w-3.5" />ピン留め</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${tagStyle[p.tag]}`}>{p.tag}</span>
                      <h2 className="text-lg font-bold">{p.title}</h2>
                    </div>
                    {p.body && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink/80">{p.body}</p>}
                    {p.file && (
                      <div className="mt-3 flex max-w-md items-center gap-3 rounded-xl border border-line bg-steel/60 p-3">
                        <FileBadge name={p.file.name} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-blue-700">{p.file.name}</p>
                          <p className="text-[11px] text-muted">{p.file.size}</p>
                        </div>
                        <span className="text-xs text-muted">プレビュー</span>
                      </div>
                    )}
                    <div className="mt-4 flex items-center gap-1 border-t border-line pt-3 text-sm">
                      <button onClick={() => setLiked({ ...liked, [p.id]: !isLiked })}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${isLiked ? "bg-rose-50 font-bold text-rose-600" : "text-muted hover:bg-steel"}`}>
                        <Icon name="heart" className="h-4 w-4" />いいね <span className="font-num">{p.likes + (isLiked ? 1 : 0)}</span>
                      </button>
                      <button className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-muted hover:bg-steel">
                        <Icon name="comment" className="h-4 w-4" />コメント
                      </button>
                      <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted">
                        <Icon name="eye" className="h-4 w-4" />既読 <span className="font-num">{p.reads}</span>/22
                      </span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="space-y-5">
        <Card title="既読状況" icon="eye">
          <div className="space-y-3 p-5">
            {posts.slice(0, 4).map((p) => (
              <div key={p.id}>
                <div className="flex justify-between text-xs"><span className="truncate pr-2">{p.title}</span><span className="font-num text-muted">{Math.round((p.reads / 22) * 100)}%</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-steel"><div className="h-full rounded-full bg-ai" style={{ width: `${(p.reads / 22) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="添付ファイル" icon="clip">
          <ul className="divide-y divide-line">
            {posts.filter((p) => p.file).slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                <FileBadge name={p.file!.name} />
                <div className="min-w-0"><p className="truncate text-xs font-medium">{p.file!.name}</p><p className="text-[10px] text-muted">{p.date} · {p.file!.size}</p></div>
              </li>
            ))}
          </ul>
        </Card>
      </aside>
    </div>
  );
}
