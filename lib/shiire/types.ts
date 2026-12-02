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

// ── 販売（受注・出荷）: orders for customers that take goods OUT of stock ──

export type HanbaiLine = {
  slug: string;
  model: string;
  name: string;
  maker: string;
  qty: number;
  unitPrice: number; // 販売単価（税抜）
};

export type HanbaiRecord = {
  id: string; // SO-YYYYMMDD-NNN
  createdAt: string; // ISO
  shipDate: string; // YYYY-MM-DD (出荷日)
  operatorId: string;
  operatorName: string;
  customer: string; // 得意先
  orderNo?: string; // 得意先の注文番号
  note?: string;
  lines: (HanbaiLine & { before: number; after: number })[];
  total: number;
};

export type HanbaiRequest = {
  customer: string;
  shipDate: string;
  orderNo?: string;
  note?: string;
  lines: HanbaiLine[];
};

/** Customers offered in the picker (demo data); anything else can be typed freely. */
export const CUSTOMERS = [
  "三島パルプ工業㈱",
  "伊予製作所㈱",
  "新居浜化学㈱",
  "東予製紙㈱",
  "川之江紙工㈱",
  "宇摩運輸㈱",
  "海外 (Alibaba)",
];
