"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  DOW, addDays, eventStyle, events as seed, md, memberById, members, mondayOf, statusStyle, todayJST,
  type CalEvent, type EventType,
} from "@/lib/portal/data";
import { Avatar, Icon } from "@/components/portal/ui";
import { useMe } from "@/components/portal/me";

const TYPES = Object.keys(eventStyle) as EventType[];
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Saved in R2 (portal/schedule.json) — see lib/portal/schedule.ts. */
type SavedEvent = Omit<CalEvent, "day"> & { date: string; createdBy: string; createdAt: string };

export default function SchedulePage() {
  return (
    <Suspense>
      <Schedule />
    </Suspense>
  );
}

function Schedule() {
  const params = useSearchParams();
  const highlight = params.get("m");
  const ME_ID = useMe().id;
  const today = todayJST();
  const todayIdx = (today.getUTCDay() + 6) % 7;
  const [week, setWeek] = useState(0);
  const [dept, setDept] = useState("全部署");
  const [saved, setSaved] = useState<SavedEvent[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [admin, setAdmin] = useState(false);
  const [loadErr, setLoadErr] = useState("");
  const [open, setOpen] = useState<CalEvent | null>(null);
  const [adding, setAdding] = useState<{ day: number; from?: CalEvent } | null>(null);

  const monday = addDays(mondayOf(today), week * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const depts = ["全部署", ...Array.from(new Set(members.map((m) => m.dept)))];
  const rows = members.filter((m) => dept === "全部署" || m.dept === dept);

  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    fetch("/api/portal/schedule", { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "読み込みに失敗しました");
        setSaved(j.events || []);
        setHidden(j.hiddenSeed || []);
        setAdmin(!!j.admin);
        setLoadErr("");
      })
      .catch((e) => setLoadErr(e instanceof Error ? e.message : "読み込みに失敗しました"));
  }, [tick]);

  const dayKeys = days.map(iso).join(",");
  const byCell = useMemo(() => {
    const keys = dayKeys.split(",");
    const map: Record<string, CalEvent[]> = {};
    const shown: CalEvent[] = [
      ...(week === 0 ? seed.filter((e) => !hidden.includes(e.id)) : []), // demo events: this week only
      ...saved.flatMap((e) => {
        const day = keys.indexOf(e.date);
        if (day < 0) return [];
        const ev: CalEvent = { id: e.id, member: e.member, day, start: e.start, end: e.end, title: e.title, type: e.type, place: e.place, allDay: e.allDay };
        return [ev];
      }),
    ];
    for (const e of shown) (map[`${e.member}-${e.day}`] ||= []).push(e);
    Object.values(map).forEach((l) => l.sort((a, b) => (a.allDay ? "" : a.start).localeCompare(b.allDay ? "" : b.start)));
    return map;
  }, [week, saved, hidden, dayKeys]);

  async function addEvent(e: CalEvent) {
    const r = await fetch("/api/portal/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: e.title, type: e.type, start: e.start, end: e.end, allDay: e.allDay, place: e.place, date: iso(days[e.day]) }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return j.error || "保存に失敗しました";
    setSaved((s) => [...s, j.event]);
    setAdding(null);
    return "";
  }

  async function removeEvent(e: CalEvent) {
    if (!confirm(`「${e.title}」を削除しますか？\nこの操作は元に戻せません。`)) return;
    const r = await fetch(`/api/portal/schedule?id=${encodeURIComponent(e.id)}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { alert(j.error || "削除に失敗しました"); return; }
    setSaved((s) => s.filter((x) => x.id !== e.id));
    if (seed.some((x) => x.id === e.id)) setHidden((h) => [...h, e.id]);
    setOpen(null);
  }

  const label = `${monday.getUTCFullYear()}年 ${md(days[0])}（月）〜 ${md(days[6])}（日）`;

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-muted">NI COLLABO</p>
          <h1 className="text-2xl font-black">グループ週間スケジュール</h1>
        </div>
        <button onClick={() => setAdding({ day: week === 0 ? todayIdx : 0 })} className="inline-flex items-center gap-2 rounded-full bg-kohaku px-5 py-2.5 text-sm font-bold text-white hover:bg-kohaku-dark">
          <Icon name="plus" className="h-4 w-4" />予定を追加
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
        <div className="flex items-center gap-1">
          <button onClick={() => setWeek(week - 1)} className="rounded-lg p-2 hover:bg-steel" aria-label="前週"><Icon name="chevL" className="h-4 w-4" /></button>
          <button onClick={() => setWeek(0)} className="rounded-lg border border-line px-3 py-1.5 text-sm font-bold hover:border-ai">今週</button>
          <button onClick={() => setWeek(week + 1)} className="rounded-lg p-2 hover:bg-steel" aria-label="次週"><Icon name="chevR" className="h-4 w-4" /></button>
        </div>
        <p className="font-num text-sm font-semibold">{label}</p>
        <select value={dept} onChange={(e) => setDept(e.target.value)} className="ml-auto rounded-lg border border-line bg-white px-3 py-1.5 text-sm outline-none focus:border-ai">
          {depts.map((d) => <option key={d}>{d}</option>)}
        </select>
        <div className="hidden flex-wrap gap-x-3 gap-y-1 xl:flex">
          {TYPES.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 text-[11px] text-muted"><span className={`h-2 w-2 rounded-full ${eventStyle[t].dot}`} />{t}</span>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[1080px] table-fixed border-collapse text-sm">
          <colgroup><col className="w-48" />{days.map((_, i) => <col key={i} />)}</colgroup>
          <thead>
            <tr className="border-b border-line">
              <th className="sticky left-0 z-10 bg-white px-4 py-3 text-left text-xs font-bold text-muted">社員（{rows.length}名）</th>
              {days.map((d, i) => {
                const isToday = week === 0 && i === todayIdx;
                return (
                  <th key={i} className={`border-l border-line px-2 py-2 text-center ${isToday ? "bg-ai text-white" : i === 5 ? "bg-blue-50/60 text-blue-700" : i === 6 ? "bg-rose-50/60 text-kohaku" : ""}`}>
                    <span className="font-num text-base font-bold">{md(d)}</span>
                    <span className="ml-1 text-xs">({DOW[i]})</span>
                    {isToday && <span className="ml-1.5 rounded bg-white/20 px-1 text-[10px]">今日</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id} className={`border-b border-line last:border-0 ${highlight === m.id || m.id === ME_ID ? "bg-amber-50/40" : ""}`}>
                <td className={`sticky left-0 z-10 px-3 py-2 align-top ${highlight === m.id ? "bg-amber-50" : "bg-white"}`}>
                  <div className="flex items-center gap-2.5">
                    <Avatar member={m} dot />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-sm font-bold">{m.name}{m.id === ME_ID && <span className="ml-1 text-[10px] text-kohaku">（自分）</span>}</p>
                      <p className="truncate text-[11px] text-muted">
                        <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle ${statusStyle[m.status]}`} />{m.status}{m.note ? ` · ${m.note}` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                {days.map((_, i) => {
                  const list = byCell[`${m.id}-${i}`] || [];
                  const isToday = week === 0 && i === todayIdx;
                  return (
                    <td key={i} className={`group relative h-20 border-l border-line p-1.5 align-top ${isToday ? "bg-blue-50/50" : i >= 5 ? "bg-steel/50" : ""}`}>
                      <div className="space-y-1">
                        {list.map((e) => (
                          <button key={e.id} onClick={() => setOpen(e)}
                            className={`block w-full rounded-md border-l-4 border px-1.5 py-1 text-left text-[11px] leading-tight transition hover:shadow ${eventStyle[e.type].chip}`}>
                            <span className="font-num font-semibold">{e.allDay ? "終日" : `${e.start}-${e.end}`}</span>
                            <span className="block truncate">{e.title}</span>
                          </button>
                        ))}
                      </div>
                      {m.id === ME_ID && (
                        <button onClick={() => setAdding({ day: i })} className="absolute bottom-1 right-1 hidden rounded bg-white p-0.5 text-muted shadow group-hover:block hover:text-ai" aria-label="追加">
                          <Icon name="plus" className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {loadErr && <p className="text-center text-sm font-bold text-kohaku">{loadErr}（<button onClick={load} className="underline">再読み込み</button>）</p>}
      {week !== 0 && <p className="text-center text-xs text-muted">※ デモ用の予定は今週分のみ表示されます（追加した予定はどの週でも表示されます）</p>}

      {open && (
        <EventModal
          e={open}
          date={days[open.day]}
          isMine={open.member === ME_ID}
          canDelete={open.member === ME_ID || admin}
          onDelete={() => removeEvent(open)}
          onClose={() => setOpen(null)}
          onCopy={() => { setAdding({ day: open.day, from: open }); setOpen(null); }}
        />
      )}
      {adding && (
        <AddModal
          day={adding.day}
          from={adding.from}
          days={days}
          meId={ME_ID}
          onClose={() => setAdding(null)}
          onAdd={addEvent}
        />
      )}
    </div>
  );
}

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

function EventModal({ e, date, isMine, canDelete, onDelete, onClose, onCopy }: { e: CalEvent; date: Date; isMine: boolean; canDelete: boolean; onDelete: () => void; onClose: () => void; onCopy: () => void }) {
  const m = memberById(e.member);
  return (
    <Modal onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${eventStyle[e.type].chip}`}>{e.type}</span>
        <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-steel"><Icon name="x" className="h-5 w-5" /></button>
      </div>
      <h3 className="mt-3 text-xl font-bold">{e.title}</h3>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex gap-3"><Icon name="calendar" className="h-4 w-4 text-muted" /><dd className="font-num">{md(date)}（{DOW[e.day]}） {e.allDay ? "終日" : `${e.start} 〜 ${e.end}`}</dd></div>
        {e.place && <div className="flex gap-3"><Icon name="home" className="h-4 w-4 text-muted" /><dd>{e.place}</dd></div>}
        <div className="flex items-center gap-3"><Avatar member={m} size="h-6 w-6" /><dd>{m.name}（{m.dept}）</dd></div>
      </dl>
      <div className="mt-6 flex items-center justify-end gap-2 border-t border-line pt-4">
        {canDelete && (
          <button onClick={onDelete} className="mr-auto inline-flex items-center gap-1.5 rounded-full border border-kohaku/40 px-4 py-2 text-sm font-bold text-kohaku hover:bg-rose-50">
            <Icon name="x" className="h-4 w-4" />削除
          </button>
        )}
        <button onClick={onClose} className="rounded-full px-4 py-2 text-sm text-muted hover:bg-steel">閉じる</button>
        <button onClick={onCopy} className="inline-flex items-center gap-1.5 rounded-full bg-ai px-5 py-2 text-sm font-bold text-white hover:bg-ai-deep">
          <Icon name="copy" className="h-4 w-4" />{isMine ? "別の日に複製" : "自分の予定にコピー"}
        </button>
      </div>
    </Modal>
  );
}

function AddModal({ day, from, days, meId, onClose, onAdd }: { day: number; from?: CalEvent; meId: string; days: Date[]; onClose: () => void; onAdd: (e: CalEvent) => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [f, setF] = useState({
    day,
    start: from?.start ?? "10:00",
    end: from?.end ?? "11:00",
    allDay: from?.allDay ?? false,
    title: from?.title ?? "",
    type: (from?.type ?? "会議") as EventType,
    place: from?.place ?? "",
  });
  const src = from ? memberById(from.member) : null;
  return (
    <Modal onClose={onClose}>
      <h3 className="text-lg font-bold">{from ? "予定をコピー" : "予定を追加"}</h3>
      {src && (
        <p className="mt-2 flex items-center gap-2 rounded-lg bg-steel px-3 py-2 text-xs text-muted">
          <Avatar member={src} size="h-5 w-5" />
          <span><b className="text-ink">{src.name}</b> さんの予定をコピーしています。内容を確認して追加してください。</span>
        </p>
      )}
      <form
        className="mt-4 space-y-3 text-sm"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (busy) return;
          if (!f.title.trim()) { setErr("件名を入力してください"); return; }
          if (!f.allDay && f.end <= f.start) { setErr("終了時間は開始時間より後にしてください"); return; }
          setBusy(true);
          setErr(await onAdd({ id: "", member: meId, ...f, allDay: f.allDay || undefined, place: f.place || undefined }));
          setBusy(false);
        }}
      >
        <input autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="件名（例: 見積フォロー）" className="w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-ai" />
        <div className="grid grid-cols-3 gap-2">
          <select value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })} className="rounded-lg border border-line px-2 py-2">
            {days.map((d, i) => <option key={i} value={i}>{md(d)}（{DOW[i]}）</option>)}
          </select>
          <input type="time" disabled={f.allDay} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} className="rounded-lg border border-line px-2 py-2 disabled:opacity-40" />
          <input type="time" disabled={f.allDay} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} className="rounded-lg border border-line px-2 py-2 disabled:opacity-40" />
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={f.allDay} onChange={(e) => setF({ ...f, allDay: e.target.checked })} />終日
        </label>
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button type="button" key={t} onClick={() => setF({ ...f, type: t })}
              className={`rounded-md border px-2 py-1 text-xs ${f.type === t ? eventStyle[t].chip + " font-bold" : "border-line text-muted"}`}>{t}</button>
          ))}
        </div>
        <input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="場所（任意）" className="w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-ai" />
        {err && <p className="text-xs font-bold text-kohaku">{err}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-muted hover:bg-steel">キャンセル</button>
          <button disabled={busy} className="rounded-full bg-ai px-5 py-2 font-bold text-white hover:bg-ai-deep disabled:opacity-50">{busy ? "保存中…" : from ? "コピーして追加" : "追加"}</button>
        </div>
      </form>
    </Modal>
  );
}
