// 取引先マスタ / 得意先別単価 / 見積 — shared by API routes and portal pages.

export type Contact = {
  id: string;
  name: string;
  dept?: string;
  title?: string;
  email?: string;
  tel?: string;
  mobile?: string;
  main?: boolean; // 主担当
};

export type TorihikiKind = "得意先" | "仕入先" | "得意先・仕入先";

export type Torihiki = {
  code: string; // 8 digits, like 機工マスター
  kind: TorihikiKind;
  name: string;
  kana?: string;
  zip?: string;
  address?: string;
  tel?: string;
  fax?: string;
  email?: string; // 代表
  closing?: string; // 締日・支払条件
  ourStaff?: string; // 自社担当 (member name)
  note?: string;
  contacts: Contact[];
  updatedAt: string;
};

export const isCustomer = (t: Torihiki) => t.kind !== "仕入先";
export const isSupplier = (t: Torihiki) => t.kind !== "得意先";

/** One agreed selling price for one customer and one item (得意先別単価). */
export type Tanka = {
  id: string;
  customerCode: string;
  slug?: string; // catalogue product, if any
  model: string; // 品番
  name: string;
  maker: string;
  price: number;
  unit?: string;
  validFrom: string; // YYYY-MM-DD
  note?: string;
  updatedBy: string;
  updatedAt: string;
};

export type MitsumoriStatus = "作成中" | "依頼中" | "回答済" | "提出済" | "受注" | "失注";
export const MITSUMORI_STATUSES: MitsumoriStatus[] = ["作成中", "依頼中", "回答済", "提出済", "受注", "失注"];
export const STATUS_STYLE: Record<MitsumoriStatus, string> = {
  作成中: "bg-steel text-muted",
  依頼中: "bg-amber-100 text-amber-900",
  回答済: "bg-blue-100 text-blue-800",
  提出済: "bg-indigo-100 text-indigo-800",
  受注: "bg-emerald-100 text-emerald-800",
  失注: "bg-rose-100 text-rose-800",
};

export type MitsumoriLine = {
  id: string;
  slug?: string;
  model: string; // 品番
  name: string;
  maker: string;
  spec?: string; // 規格・寸法
  qty: number;
  unit: string;
  supplierCode?: string;
  supplierName?: string;
  irai: boolean; // 見積依頼に含める
  cost?: number; // 原価（仕入先回答単価）
  supplierLeadTime?: string; // 仕入先回答納期
  price?: number; // 売単価
  listPrice?: number; // 定価
  leadTime?: string; // 得意先回答納期
  note?: string;
};

export type Mitsumori = {
  id: string; // Q-YYYYMMDD-NNN
  date: string;
  status: MitsumoriStatus;
  customerCode?: string;
  customerName: string;
  customerContact?: string; // 担当者名（○○様）
  subject: string; // 件名
  validUntil?: string; // 有効期限
  delivery?: string; // 納期（全体）
  place?: string; // 受渡場所
  payment?: string; // 支払条件
  replyBy?: string; // 見積依頼の回答期限
  note?: string;
  lines: MitsumoriLine[];
  salesIds?: string[]; // 受注 → 売上伝票 (SO-...)
  operatorId: string;
  operatorName: string;
  createdAt: string;
  updatedAt: string;
};

export const UNITS = ["個", "本", "台", "セット", "m", "箱", "枚", "式", "ヶ"];

export const yen = (n: number) => `¥${Math.round(n).toLocaleString("ja-JP")}`;
export const TAX_RATE = 0.1;

export function totals(m: Pick<Mitsumori, "lines">) {
  const sub = m.lines.reduce((s, l) => s + Math.round((l.price ?? 0) * l.qty), 0);
  const cost = m.lines.reduce((s, l) => s + Math.round((l.cost ?? 0) * l.qty), 0);
  const tax = Math.floor(sub * TAX_RATE);
  return { sub, tax, total: sub + tax, cost, gross: sub - cost, rate: sub ? Math.round(((sub - cost) / sub) * 1000) / 10 : 0 };
}

export const SELF = {
  name: "サトー産業", // as on /company; legal form not stated there
  en: "SATOH INDUSTRIES CO., LTD.",
  zip: "〒799-0404",
  address: "愛媛県四国中央市三島宮川1丁目10-19",
  tel: "0896-23-2031",
  fax: "0896-24-1065",
};

export const rid = () => Math.random().toString(36).slice(2, 10);
