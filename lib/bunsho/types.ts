// 報告書・ファイル (VS Navi): folder tree. Root = 日報 (one sub-folder per employee) + shared folders.
// Client-safe: no server imports.

export const NIPPOU = "日報";
export const DEFAULT_FOLDERS = ["会議議事録", "売上まとめ", "メーカーカタログ", "見積書", "輸出書類", "営業資料", "社内規程", "展示会"];
export const KINDS = ["日報", "週報", "出張報告", "訪問報告"] as const;
export type Kind = (typeof KINDS)[number];

export type Comment = { by: string; name: string; text: string; at: string };
export type Nippou = {
  id: string; author: string; authorName: string;
  date: string; // YYYY-MM-DD (業務日)
  kind: Kind; title: string; body: string;
  createdAt: string; updatedAt?: string;
  comments: Comment[]; readBy: string[];
};
export type Bunsho = {
  id: string; folder: string; name: string; size: number;
  key?: string; // R2 object; absent (and no url) = demo entry (no file behind it)
  url?: string; // link entry (e.g. a maker's online catalog): no stored file
  type?: string; by: string; byName: string; at: string;
};
export type BunshoDoc = { version: 1; folders: string[]; reports: Nippou[]; files: Bunsho[] };

export const fmtSize = (n: number) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`;

export const kindStyle: Record<Kind, string> = {
  日報: "bg-blue-100 text-blue-800",
  週報: "bg-violet-100 text-violet-800",
  出張報告: "bg-sky-100 text-sky-800",
  訪問報告: "bg-amber-100 text-amber-900",
};

/** Files larger than this go browser → R2 directly (Vercel caps request bodies at ~4.5MB). */
export const SERVER_UPLOAD_MAX = 4 * 1024 * 1024;
export const FILE_MAX = 200 * 1024 * 1024;
