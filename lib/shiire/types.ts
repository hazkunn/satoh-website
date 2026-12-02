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

/** Extra per-line fields used by the 伝票入力 screens (not the homepage carts). */
export type SlipLineExtra = {
  id?: string;
  spec?: string; // 規格・寸法
  unit?: string;
  fromStock?: boolean; // true = 在庫から出荷 / 入庫して在庫に計上（stock changes）; false = 直送・取寄（no stock change）
  cost?: number; // 原価単価（売上伝票）
  supplierCode?: string;
  supplierName?: string;
  note?: string;
};

export type SlipStatus = "有効" | "取消";

export type ShiireRecord = {
  id: string; // PO-YYYYMMDD-NNN
  createdAt: string; // ISO
  deliveredOn: string; // YYYY-MM-DD (納品日)
  operatorId: string;
  operatorName: string;
  supplier: string;
  slipNo?: string; // 仕入先の納品書番号
  note?: string;
  lines: (ShiireLine & SlipLineExtra & { before?: number; after?: number })[];
  total: number;
  // 伝票入力 only
  supplierCode?: string;
  linkedSo?: string; // 売上仕入同時: the 売上伝票 this purchase was made for
  status?: SlipStatus;
  cancelledAt?: string;
  cancelledBy?: string;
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

/** 手入力商品: new items that are not in the homepage catalogue. They live in the
 *  stock document under this slug, with 品番 as the model and their own name/maker. */
export const MANUAL_SLUG = "manual";
export const isManual = (slug: string) => slug === MANUAL_SLUG;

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
  lines: (HanbaiLine & SlipLineExtra & { before?: number; after?: number })[];
  total: number;
  // 伝票入力 only
  customerCode?: string;
  customerContact?: string; // 得意先担当
  deliveryTo?: string; // 納入先
  mitsumoriId?: string; // 見積No
  linkedPo?: string[]; // 売上仕入同時: purchase slips made with this sale
  status?: SlipStatus;
  cancelledAt?: string;
  cancelledBy?: string;
};

/** Payload of the 売上入力 / 仕入入力 screens. */
export type SlipLineInput = {
  id?: string; slug?: string; model: string; name: string; maker: string; spec?: string; qty: number; unit?: string;
  price: number; // 売単価 or 仕入単価
  cost?: number; supplierCode?: string; supplierName?: string; fromStock?: boolean; note?: string;
};
export type UriageInput = {
  customerCode?: string; customer: string; customerContact?: string; deliveryTo?: string; shipDate: string; orderNo?: string;
  mitsumoriId?: string; note?: string; lines: SlipLineInput[];
  doShiire?: boolean; // 売上仕入同時: also make 仕入伝票 per supplier for lines with 仕入先+原価 that are not from stock
};
export type ShiireInput = {
  supplierCode?: string; supplier: string; deliveredOn: string; slipNo?: string; note?: string; lines: SlipLineInput[];
};

export const TAX = 0.1;
export const taxOf = (sub: number) => Math.floor(sub * TAX);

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
