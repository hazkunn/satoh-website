import "server-only";
import { readR2Json } from "@/lib/r2Json";
import { updateJson } from "@/lib/r2Tx";
import { MasterError } from "@/lib/master/store";
import { eventStyle, events as seed, type EventType } from "@/lib/portal/data";
import { isAdmin } from "@/lib/portal/auth";

/** A saved schedule event (R2 portal/schedule.json). `date` is YYYY-MM-DD (JST). */
export type SavedEvent = {
  id: string;
  member: string;
  date: string;
  start: string;
  end: string;
  title: string;
  type: EventType;
  place?: string;
  allDay?: boolean;
  createdBy: string;
  createdAt: string;
};

type Doc = { version: 1; events: SavedEvent[]; hiddenSeed: string[] };
const KEY = "portal/schedule.json";
const EMPTY: Doc = { version: 1, events: [], hiddenSeed: [] };
const fresh = (): Doc => ({ version: 1, events: [], hiddenSeed: [] });

export async function listSchedule() {
  const d = await readR2Json<Doc>(KEY, EMPTY);
  return { events: d.events || [], hiddenSeed: d.hiddenSeed || [] };
}

const TIME = /^\d{2}:\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function addEvent(me: { id: string }, b: Partial<SavedEvent>) {
  const title = String(b.title || "").trim().slice(0, 100);
  const place = String(b.place || "").trim().slice(0, 100);
  const date = String(b.date || "");
  const allDay = !!b.allDay;
  const start = allDay ? "00:00" : String(b.start || "");
  const end = allDay ? "23:59" : String(b.end || "");
  const type = b.type as EventType;
  if (!title) throw new MasterError("件名を入力してください");
  if (!DATE.test(date)) throw new MasterError("日付が不正です");
  if (!(type in eventStyle)) throw new MasterError("種類が不正です");
  if (!allDay && (!TIME.test(start) || !TIME.test(end))) throw new MasterError("時間を入力してください");
  if (!allDay && end <= start) throw new MasterError("終了時間は開始時間より後にしてください");
  const ev: SavedEvent = {
    id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    member: me.id, date, start, end, title, type,
    ...(place ? { place } : {}), ...(allDay ? { allDay: true } : {}),
    createdBy: me.id, createdAt: new Date().toISOString(),
  };
  await updateJson("schedule", KEY, fresh(), (d) => { (d.events ||= []).push(ev); });
  return ev;
}

/** Delete an event: only its owner or an admin. Demo (seed) events are hidden instead. */
export async function deleteEvent(me: { id: string }, id: string) {
  const s = seed.find((e) => e.id === id);
  await updateJson("schedule", KEY, fresh(), (d) => {
    d.events ||= [];
    d.hiddenSeed ||= [];
    const owner = s ? s.member : d.events.find((e) => e.id === id)?.member;
    if (!owner) throw new MasterError("予定が見つかりません（既に削除されています）");
    if (owner !== me.id && !isAdmin(me.id)) throw new MasterError("他の人の予定は削除できません");
    if (s) { if (!d.hiddenSeed.includes(id)) d.hiddenSeed.push(id); }
    else d.events = d.events.filter((e) => e.id !== id);
  });
}
