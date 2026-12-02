// Shared (client-safe) types for 仕入入庫 — receiving goods into the
// homepage stock (R2 inventory/stock.json) from the internal portal.

export type ShiireLine = {
  slug: string;
  model: string;
  name: string;
  maker: string;
  qty: number;
  unitCost: number;
};

export type ShiireRecord = {
  id: string; // PO-YYYYMMDD-NNN
  createdAt: string; // ISO
  deliveredOn: string; // YYYY-MM-DD (納品日)
  operatorId: string;
  operatorName: string;
  supplier: string;
  slipNo?: string; // 仕入先の納品書番号
  note?: string;
  lines: (ShiireLine & { before: number; after: number })[];
  total: number;
};

export type ShiireRequest = {
  supplier: string;
  deliveredOn: string;
  slipNo?: string;
  note?: string;
  lines: ShiireLine[];
};

/** Suppliers offered in the picker; anything else can be typed freely. */
export const SUPPLIERS = [
  "西日本機工商事㈱",
  "四国ベアリング㈱",
  "瀬戸内資材㈱",
  "大阪ポンプ販売㈱",
  "三ツ星ベルト販売㈱",
  "愛媛機材センター㈱",
];

export const yen = (n: number) => `¥${Math.round(n).toLocaleString("ja-JP")}`;
export const lineKey = (slug: string, model: string) => `${slug}::${model}`;
