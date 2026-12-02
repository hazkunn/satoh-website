import "server-only";
import { readR2Json } from "@/lib/r2Json";
import { transact } from "@/lib/r2Tx";
import { deleteFromR2 } from "@/lib/r2";
import { MasterError } from "@/lib/master/store";
import { files as demoFiles, reports as demoReports, memberById } from "@/lib/portal/data";
import { DEFAULT_FOLDERS, FILE_MAX, KINDS, NIPPOU, type Bunsho, type BunshoDoc, type Kind, type Nippou } from "./types";

// R2 portal/bunsho.json. First read seeds it with the demo reports/files so the screen is not empty.
const K = "portal/bunsho.json";
export const FILE_PREFIX = "portal/bunsho/";
type Op = { id: string; name: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const s = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const now = () => new Date().toISOString();
const md = (d: string) => { const [m, day] = d.split("/").map(Number); return `2026-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`; };
const demoSize = (x: string) => Math.round(parseFloat(x) * (x.endsWith("MB") ? 1024 * 1024 : 1024));

function seed(): BunshoDoc {
  const reports: Nippou[] = demoReports.map((r) => ({
    id: `NP-${md(r.date).replaceAll("-", "")}-${r.id}`, author: r.author, authorName: memberById(r.author).name,
    date: md(r.date), kind: r.kind, title: r.title, body: r.body, createdAt: `${md(r.date)}T09:00:00.000Z`,
    comments: [], readBy: r.read ? [r.author, "m8"] : [r.author],
  }));
  const files: Bunsho[] = [
    ...demoFiles.map((f, i) => ({
      id: `F-demo-${i + 1}`, folder: f.name.includes("カタログ") ? "メーカーカタログ" : f.folder, name: f.name, size: demoSize(f.size),
      by: f.by, byName: memberById(f.by).name, at: `${md(f.date)}T09:00:00.000Z`,
    })),
    { id: "F-demo-20", folder: "会議議事録", name: "営業会議_議事録_2026-12-01.docx", size: 42 * 1024, by: "m3", byName: memberById("m3").name, at: "2026-12-01T09:00:00.000Z" },
    { id: "F-demo-21", folder: "売上まとめ", name: "売上集計_2026年11月.xlsx", size: 88 * 1024, by: "m7", byName: memberById("m7").name, at: "2026-12-01T09:00:00.000Z" },
  ];
  return { version: 1, folders: [...DEFAULT_FOLDERS], reports, files };
}

export async function readDoc(): Promise<BunshoDoc> {
  const d = await readR2Json<BunshoDoc | null>(K, null);
  if (d) return d;
  return mutate((x) => x); // first use: seed it (safely, in case two people open it at once)
}

// Every change runs as one locked read-modify-write (lib/r2Tx.ts), so parallel saves can't erase each other.
function mutate<T>(fn: (d: BunshoDoc) => T): Promise<T> {
  return transact("bunsho", async (tx) => {
    const d = (await tx.read<BunshoDoc | null>(K, null)) || seed();
    const out = fn(d);
    tx.write(K, d);
    return out;
  });
}

const findReport = (d: BunshoDoc, id: string) => {
  const r = d.reports.find((x) => x.id === id);
  if (!r) throw new MasterError("報告書が見つかりません");
  return r;
};

export function saveReport(b: Partial<Nippou>, op: Op) {
  const title = s(b.title, 120), body = s(b.body, 8000);
  if (!title) throw new MasterError("タイトルを入力してください");
  const kind = (KINDS as readonly string[]).includes(s(b.kind)) ? (s(b.kind) as Kind) : "日報";
  const date = s(b.date, 10);
  if (!DATE.test(date)) throw new MasterError("日付が不正です");
  return mutate((d) => {
    if (b.id) { // edit own report
      const r = findReport(d, b.id);
      if (r.author !== op.id) throw new MasterError("自分の報告書のみ編集できます");
      Object.assign(r, { title, body, kind, date, updatedAt: now() });
      return r;
    }
    const day = date.replaceAll("-", "");
    const used = d.reports.filter((r) => r.id.startsWith(`NP-${day}-`) && /\d{3}$/.test(r.id)).map((r) => Number(r.id.slice(-3)));
    const r: Nippou = {
      id: `NP-${day}-${String((used.length ? Math.max(...used) : 0) + 1).padStart(3, "0")}`,
      author: op.id, authorName: op.name, date, kind, title, body, createdAt: now(), comments: [], readBy: [op.id],
    };
    d.reports.unshift(r);
    return r;
  });
}

export const deleteReport = (id: string, op: Op) => mutate((d) => {
  const r = findReport(d, id);
  if (r.author !== op.id) throw new MasterError("自分の報告書のみ削除できます");
  d.reports = d.reports.filter((x) => x.id !== id);
  return { id };
});

export const addComment = (id: string, text: string, op: Op) => mutate((d) => {
  const t = s(text, 1000);
  if (!t) throw new MasterError("コメントを入力してください");
  const r = findReport(d, id);
  r.comments.push({ by: op.id, name: op.name, text: t, at: now() });
  if (!r.readBy.includes(op.id)) r.readBy.push(op.id);
  return r;
});

export const markRead = (id: string, op: Op) => mutate((d) => {
  const r = findReport(d, id);
  if (!r.readBy.includes(op.id)) r.readBy.push(op.id);
  return r;
});

export const addFolder = (name: string) => mutate((d) => {
  const n = s(name, 40).replace(/[\\/]/g, "");
  if (!n) throw new MasterError("フォルダ名を入力してください");
  if (n === NIPPOU || d.folders.includes(n)) throw new MasterError("同じ名前のフォルダがあります");
  d.folders.push(n);
  return { folders: d.folders };
});

export const removeFolder = (name: string) => mutate((d) => {
  if (!d.folders.includes(name)) throw new MasterError("フォルダが見つかりません");
  if (d.files.some((f) => f.folder === name)) throw new MasterError("ファイルが入っているフォルダは削除できません");
  d.folders = d.folders.filter((f) => f !== name);
  return { folders: d.folders };
});

const safeName = (name: string) => name.replace(/[^\w.-]/g, "_").slice(-80) || "file";
export const newFileKey = (name: string) => `${FILE_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName(name)}`;

export const registerFile = (b: Partial<Bunsho>, op: Op) => mutate((d) => {
  const folder = s(b.folder, 40), name = s(b.name, 160), key = s(b.key, 300);
  if (!d.folders.includes(folder)) throw new MasterError("フォルダが見つかりません");
  if (!name) throw new MasterError("ファイル名が不正です");
  if (!key.startsWith(FILE_PREFIX) || key.includes("..")) throw new MasterError("ファイルが不正です");
  const size = typeof b.size === "number" && b.size > 0 && b.size <= FILE_MAX ? Math.round(b.size) : 0;
  const f: Bunsho = {
    id: `F-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, folder, name, size, key,
    type: s(b.type, 100) || undefined, by: op.id, byName: op.name, at: now(),
  };
  d.files.unshift(f);
  return f;
});

export const registerLink = (b: Partial<Bunsho>, op: Op) => mutate((d) => {
  const folder = s(b.folder, 40), name = s(b.name, 160), url = s(b.url, 1000);
  if (!d.folders.includes(folder)) throw new MasterError("フォルダが見つかりません");
  if (!name) throw new MasterError("名前を入力してください");
  let ok = false;
  try { ok = ["http:", "https:"].includes(new URL(url).protocol); } catch { /* invalid */ }
  if (!ok) throw new MasterError("URLが不正です（http/https）");
  const f: Bunsho = {
    id: `F-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, folder, name, size: 0, url,
    by: op.id, byName: op.name, at: now(),
  };
  d.files.unshift(f);
  return f;
});

export async function deleteFile(id: string, op: Op) {
  const f = await mutate((d) => {
    const x = d.files.find((y) => y.id === id);
    if (!x) throw new MasterError("ファイルが見つかりません");
    if (x.by !== op.id) throw new MasterError("自分がアップロードしたファイルのみ削除できます");
    d.files = d.files.filter((y) => y.id !== id);
    return x;
  });
  if (f.key) await deleteFromR2(f.key).catch(() => undefined);
  return { id };
}
