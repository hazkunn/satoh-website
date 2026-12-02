"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { files as seedFiles, folders, memberById, reports as seed, type FileItem, type Report } from "@/lib/portal/data";
import { Avatar, FileBadge, Icon } from "@/components/portal/ui";
import { useMe } from "@/components/portal/me";

export default function ReportsPage() {
  return (
    <Suspense>
      <Reports />
    </Suspense>
  );
}

const KINDS: Report["kind"][] = ["日報", "週報", "出張報告", "訪問報告"];
const kindStyle: Record<Report["kind"], string> = {
  日報: "bg-blue-100 text-blue-800",
  週報: "bg-violet-100 text-violet-800",
  出張報告: "bg-sky-100 text-sky-800",
  訪問報告: "bg-amber-100 text-amber-900",
};

function Reports() {
  const params = useSearchParams();
  const me = useMe();
  const [tab, setTab] = useState<"reports" | "files">("reports");
  const [list, setList] = useState<Report[]>(seed);
  const [writing, setWriting] = useState(params.get("new") === "1");
  const [kind, setKind] = useState<Report["kind"] | "すべて">("すべて");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ kind: "日報" as Report["kind"], title: "", body: "" });

  const [fileList, setFileList] = useState<FileItem[]>(seedFiles);
  const [folder, setFolder] = useState<string>("すべて");

  const shown = list.filter((r) => kind === "すべて" || r.kind === kind);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setList((l) => [{ id: `n${Date.now()}`, author: me.id, date: "今日", ...draft, comments: 0, read: true }, ...l]);
    setDraft({ kind: "日報", title: "", body: "" });
    setWriting(false);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-muted">VS NAVI</p>
          <h1 className="text-2xl font-black">報告書・ファイル</h1>
        </div>
        <div className="flex gap-1 rounded-full border border-line bg-white p-1">
          {([["reports", "報告書", "doc"], ["files", "ファイル", "folder"]] as const).map(([k, l, i]) => (
            <button key={k} onClick={() => setTab(k)} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold transition ${tab === k ? "bg-ai text-white" : "text-muted hover:text-ink"}`}>
              <Icon name={i} className="h-4 w-4" />{l}
            </button>
          ))}
        </div>
      </div>

      {tab === "reports" ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(["すべて", ...KINDS] as const).map((k) => (
              <button key={k} onClick={() => setKind(k)} className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${kind === k ? "border-ai bg-ai text-white" : "border-line bg-white text-muted hover:border-ai"}`}>{k}</button>
            ))}
            {!writing && (
              <button onClick={() => setWriting(true)} className="ml-auto inline-flex items-center gap-2 rounded-full bg-kohaku px-5 py-2 text-sm font-bold text-white hover:bg-kohaku-dark">
                <Icon name="plus" className="h-4 w-4" />報告書を書く
              </button>
            )}
          </div>

          {writing && (
            <form onSubmit={submit} className="rounded-2xl border-2 border-ai/30 bg-white p-5 shadow-lg">
              <div className="flex flex-wrap items-center gap-2">
                <Avatar member={me} />
                <span className="text-sm font-bold">{me.name}</span>
                <span className="text-xs text-muted">の報告書</span>
                <div className="ml-auto flex gap-1.5">
                  {KINDS.map((k) => (
                    <button type="button" key={k} onClick={() => setDraft({ ...draft, kind: k })} className={`rounded-full px-3 py-1 text-xs font-bold ${draft.kind === k ? kindStyle[k] : "bg-steel text-muted"}`}>{k}</button>
                  ))}
                </div>
              </div>
              <input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="タイトル（例: 海外案件 見積送付）"
                className="mt-4 w-full border-b border-line pb-2 text-lg font-bold outline-none focus:border-ai" />
              <textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={6}
                placeholder={"■ 本日の業務\n■ 成果・進捗\n■ 課題・明日の予定"} className="mt-3 w-full resize-none text-sm leading-relaxed outline-none" />
              <div className="flex justify-end gap-2 border-t border-line pt-3">
                <button type="button" onClick={() => setWriting(false)} className="rounded-full px-4 py-2 text-sm text-muted hover:bg-steel">キャンセル</button>
                <button disabled={!draft.title.trim()} className="rounded-full bg-ai px-5 py-2 text-sm font-bold text-white hover:bg-ai-deep disabled:opacity-50">提出する</button>
              </div>
            </form>
          )}

          <ul className="overflow-hidden rounded-2xl border border-line bg-white">
            {shown.map((r) => {
              const a = memberById(r.author);
              const isOpen = openId === r.id;
              return (
                <li key={r.id} className="border-b border-line last:border-0">
                  <button onClick={() => { setOpenId(isOpen ? null : r.id); setList((l) => l.map((x) => (x.id === r.id ? { ...x, read: true } : x))); }}
                    className="flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-steel/60">
                    <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${r.read ? "bg-transparent" : "bg-kohaku"}`} />
                    <Avatar member={a} size="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${kindStyle[r.kind]}`}>{r.kind}</span>
                        <span className="font-bold text-ink">{a.name}</span>
                        <span>{a.dept}</span>
                        <span className="font-num">{r.date}</span>
                      </div>
                      <p className={`mt-1 ${r.read ? "font-medium" : "font-bold"}`}>{r.title}</p>
                      <p className={`mt-0.5 text-sm text-muted ${isOpen ? "whitespace-pre-wrap" : "line-clamp-1"}`}>{r.body}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted"><Icon name="comment" className="h-4 w-4" />{r.comments}</span>
                  </button>
                  {isOpen && (
                    <div className="flex gap-2 bg-steel/60 px-5 py-3 pl-[4.75rem]">
                      <input placeholder="コメントを入力…" className="flex-1 rounded-full border border-line bg-white px-4 py-2 text-sm outline-none focus:border-ai" />
                      <button className="rounded-full bg-ai px-4 text-sm font-bold text-white">送信</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
          <nav className="space-y-1 rounded-2xl border border-line bg-white p-3">
            {(["すべて", ...folders] as const).map((f) => (
              <button key={f} onClick={() => setFolder(f)} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${folder === f ? "bg-blue-50 font-bold text-ai" : "hover:bg-steel"}`}>
                <Icon name="folder" className={`h-4 w-4 ${folder === f ? "text-ai" : "text-amber-500"}`} />
                <span className="flex-1 text-left">{f}</span>
                <span className="font-num text-xs text-muted">{f === "すべて" ? fileList.length : fileList.filter((x) => x.folder === f).length}</span>
              </button>
            ))}
          </nav>
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-white py-8 text-sm text-muted transition hover:border-ai hover:text-ai">
              <Icon name="upload" className="h-7 w-7" />
              ここにファイルをドロップ、またはクリックしてアップロード{folder !== "すべて" && `（${folder}）`}
              <input type="file" multiple className="hidden" onChange={(e) => {
                const fs = Array.from(e.target.files || []);
                setFileList((l) => [...fs.map((f) => ({ name: f.name, folder: folder === "すべて" ? "営業資料" : folder, size: `${Math.max(1, Math.round(f.size / 1024))}KB`, by: me.id, date: "今日" })), ...l]);
              }} />
            </label>
            <div className="overflow-hidden rounded-2xl border border-line bg-white">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-steel/60 text-left text-[11px] text-muted">
                  <tr><th className="px-5 py-2.5 font-bold">ファイル名</th><th className="font-bold">フォルダ</th><th className="font-bold">更新者</th><th className="font-bold">更新日</th><th className="px-5 text-right font-bold">サイズ</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {fileList.filter((f) => folder === "すべて" || f.folder === folder).map((f, i) => (
                    <tr key={i} className="hover:bg-steel/60">
                      <td className="px-5 py-2.5"><div className="flex items-center gap-3"><FileBadge name={f.name} /><span className="font-medium">{f.name}</span></div></td>
                      <td className="text-xs text-muted">{f.folder}</td>
                      <td className="text-xs">{memberById(f.by).name}</td>
                      <td className="font-num text-xs text-muted">{f.date}</td>
                      <td className="px-5 text-right font-num text-xs text-muted">{f.size}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
