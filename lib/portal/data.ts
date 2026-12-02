// Demo data for the internal portal (/portal). Everything here is fictional:
// people, customers, suppliers and prices are placeholders for a presentation.
// Replace with real sources (機工マスター export, NI Collabo, VS Navi) later.

export type Status = "在社" | "外出" | "会議中" | "出張" | "休暇" | "テレワーク";

export type Member = {
  id: string;
  name: string;
  kana: string;
  dept: string;
  role?: string;
  status: Status;
  note?: string;
};

export const ME_ID = "m8";

export const members: Member[] = [
  { id: "m1", name: "佐々木 大輔", kana: "ササキ", dept: "役員", role: "代表取締役", status: "外出", note: "14:30 帰社予定" },
  { id: "m2", name: "田中 美穂", kana: "タナカ", dept: "総務経理", status: "在社" },
  { id: "m3", name: "高橋 誠", kana: "タカハシ", dept: "営業部", role: "部長", status: "会議中", note: "営業会議" },
  { id: "m4", name: "伊藤 直樹", kana: "イトウ", dept: "営業部", status: "外出", note: "東予製紙 訪問" },
  { id: "m5", name: "渡辺 彩", kana: "ワタナベ", dept: "営業部", status: "在社" },
  { id: "m6", name: "山本 拓也", kana: "ヤマモト", dept: "営業部", status: "出張", note: "大阪 〜12/4" },
  { id: "m7", name: "中村 由紀", kana: "ナカムラ", dept: "総務経理", status: "在社" },
  { id: "m8", name: "小林 翔", kana: "コバヤシ", dept: "輸出", role: "海外営業", status: "在社" },
  { id: "m9", name: "加藤 健太", kana: "カトウ", dept: "倉庫・物流", status: "在社" },
  { id: "m10", name: "吉田 恵", kana: "ヨシダ", dept: "営業事務", status: "テレワーク" },
  { id: "m11", name: "山田 浩二", kana: "ヤマダ", dept: "営業部", status: "在社" },
  { id: "m12", name: "松本 亮", kana: "マツモト", dept: "技術サポート", status: "休暇" },
];

export const memberById = (id: string) => members.find((m) => m.id === id)!;

export const statusStyle: Record<Status, string> = {
  在社: "bg-emerald-500",
  外出: "bg-amber-500",
  会議中: "bg-violet-500",
  出張: "bg-sky-500",
  休暇: "bg-slate-400",
  テレワーク: "bg-teal-500",
};

// ---------------------------------------------------------------- schedule
export type EventType = "来客" | "外出" | "会議" | "Web会議" | "出張" | "同行" | "作業" | "休暇";

export const eventStyle: Record<EventType, { chip: string; dot: string }> = {
  来客: { chip: "bg-amber-50 border-amber-300 text-amber-900", dot: "bg-amber-400" },
  外出: { chip: "bg-rose-50 border-rose-300 text-rose-900", dot: "bg-rose-400" },
  会議: { chip: "bg-violet-50 border-violet-300 text-violet-900", dot: "bg-violet-400" },
  Web会議: { chip: "bg-orange-50 border-orange-300 text-orange-900", dot: "bg-orange-400" },
  出張: { chip: "bg-sky-50 border-sky-300 text-sky-900", dot: "bg-sky-400" },
  同行: { chip: "bg-cyan-50 border-cyan-300 text-cyan-900", dot: "bg-cyan-400" },
  作業: { chip: "bg-slate-50 border-slate-300 text-slate-800", dot: "bg-slate-400" },
  休暇: { chip: "bg-zinc-100 border-zinc-300 text-zinc-600", dot: "bg-zinc-400" },
};

export type CalEvent = {
  id: string;
  member: string;
  day: number; // 0 = Monday of the current week
  start: string;
  end: string;
  title: string;
  type: EventType;
  place?: string;
  allDay?: boolean;
};

export const events: CalEvent[] = [
  { id: "e1", member: "m1", day: 2, start: "10:00", end: "11:00", title: "来客 仕入先 営業担当", type: "来客", place: "応接室" },
  { id: "e2", member: "m1", day: 2, start: "11:30", end: "14:30", title: "外出 ロータリー例会", type: "外出" },
  { id: "e3", member: "m1", day: 3, start: "10:00", end: "12:00", title: "Web会議 四国ブロック経営会議", type: "Web会議" },
  { id: "e4", member: "m1", day: 3, start: "13:00", end: "17:00", title: "Web会議 ベトナム高度外国人材", type: "Web会議" },
  { id: "e5", member: "m1", day: 4, start: "15:00", end: "16:00", title: "外出 関税会", type: "外出" },
  { id: "e6", member: "m2", day: 2, start: "09:30", end: "10:30", title: "来客 信用金庫 2名", type: "来客", place: "応接室" },
  { id: "e7", member: "m2", day: 4, start: "13:00", end: "15:00", title: "月次決算 締め", type: "作業" },
  { id: "e8", member: "m3", day: 0, start: "08:20", end: "09:00", title: "営業グループ会", type: "会議", place: "会議室A" },
  { id: "e9", member: "m3", day: 3, start: "17:30", end: "18:30", title: "営業会議", type: "会議", place: "会議室A" },
  { id: "e10", member: "m3", day: 4, start: "08:30", end: "09:00", title: "会議 ビズナビ", type: "会議" },
  { id: "e11", member: "m4", day: 2, start: "10:00", end: "12:00", title: "東予製紙 定期訪問", type: "外出" },
  { id: "e12", member: "m4", day: 3, start: "17:30", end: "18:30", title: "営業会議", type: "会議", place: "会議室A" },
  { id: "e13", member: "m4", day: 4, start: "09:00", end: "15:00", title: "三島パルプ N-6 整備立会い", type: "作業" },
  { id: "e14", member: "m5", day: 1, start: "13:30", end: "14:30", title: "同行 ポンプメーカー", type: "同行" },
  { id: "e15", member: "m5", day: 3, start: "17:30", end: "18:30", title: "営業会議", type: "会議", place: "会議室A" },
  { id: "e16", member: "m6", day: 1, start: "08:00", end: "18:00", title: "出張 大阪 展示会下見", type: "出張", allDay: true },
  { id: "e17", member: "m6", day: 2, start: "08:00", end: "18:00", title: "出張 大阪 展示会下見", type: "出張", allDay: true },
  { id: "e18", member: "m6", day: 3, start: "08:00", end: "18:00", title: "出張 大阪 帰社", type: "出張", allDay: true },
  { id: "e19", member: "m7", day: 2, start: "14:00", end: "15:00", title: "社労士 打合せ", type: "Web会議" },
  { id: "e20", member: "m8", day: 2, start: "11:00", end: "11:30", title: "海外バイヤー 見積フォロー", type: "Web会議" },
  { id: "e21", member: "m8", day: 3, start: "15:00", end: "16:00", title: "フォワーダー 出荷打合せ", type: "Web会議" },
  { id: "e22", member: "m8", day: 4, start: "10:00", end: "12:00", title: "輸出梱包 立会い", type: "作業", place: "倉庫" },
  { id: "e23", member: "m9", day: 2, start: "13:00", end: "16:00", title: "入荷検品 ツルミポンプ", type: "作業", place: "倉庫" },
  { id: "e24", member: "m9", day: 4, start: "10:00", end: "12:00", title: "輸出梱包", type: "作業", place: "倉庫" },
  { id: "e25", member: "m11", day: 4, start: "13:30", end: "14:30", title: "同行 空圧機器メーカー", type: "同行" },
  { id: "e26", member: "m11", day: 0, start: "09:00", end: "16:00", title: "月例点検", type: "作業" },
  { id: "e27", member: "m12", day: 2, start: "00:00", end: "23:59", title: "有給休暇", type: "休暇", allDay: true },
  { id: "e28", member: "m12", day: 1, start: "10:00", end: "12:00", title: "ホイスト修理 現地対応", type: "外出" },
  { id: "e29", member: "m10", day: 2, start: "09:00", end: "18:00", title: "テレワーク", type: "作業", allDay: true },
];

// ---------------------------------------------------------------- board
export type Post = {
  id: string;
  author: string;
  ago: string;
  date: string;
  tag: "連絡" | "お知らせ" | "価格改定" | "共有" | "重要";
  title: string;
  body: string;
  file?: { name: string; size: string };
  reads: number;
  likes: number;
  pinned?: boolean;
};

export const tagStyle: Record<Post["tag"], string> = {
  重要: "bg-kohaku text-white",
  連絡: "bg-blue-100 text-blue-800",
  お知らせ: "bg-emerald-100 text-emerald-800",
  価格改定: "bg-amber-100 text-amber-900",
  共有: "bg-violet-100 text-violet-800",
};

export const posts: Post[] = [
  { id: "p1", author: "m2", ago: "1時間前", date: "12/2 9:12", tag: "重要", title: "年末年始の営業日程について", body: "12/27(日)〜1/4(月)は休業となります。最終出荷は12/25(金)正午受付分までです。", file: { name: "年末年始休業のお知らせ.pdf", size: "112KB" }, reads: 18, likes: 4, pinned: true },
  { id: "p2", author: "m3", ago: "昨日", date: "12/1 9:42", tag: "連絡", title: "冬季キャンペーン 進捗", body: "11月末時点の集計です。目標比 82%。残り2週間、重点品目はベアリングとVベルトです。", file: { name: "冬季キャンペーン集計_1130.pdf", size: "58.7KB" }, reads: 21, likes: 7 },
  { id: "p3", author: "m7", ago: "昨日", date: "12/1 7:50", tag: "お知らせ", title: "仕入先より 出荷業務停止日のご案内", body: "瀬戸内資材㈱より年末の出荷停止日の連絡がありました。手配の際はご確認ください。", file: { name: "出荷業務停止日.pdf", size: "60.6KB" }, reads: 16, likes: 6 },
  { id: "p4", author: "m7", ago: "2日前", date: "11/30 15:03", tag: "価格改定", title: "西日本機工商事 取扱商品 価格改定", body: "2027年1月出荷分より一部商品が平均4%値上げとなります。見積中の案件は担当者へ共有をお願いします。", file: { name: "価格改定のご案内.pdf", size: "4.48MB" }, reads: 19, likes: 8 },
  { id: "p5", author: "m3", ago: "2日前", date: "11/30 13:37", tag: "連絡", title: "朝掃除 担当場所の変更", body: "12/1(火)より朝掃除の担当場所が変わります。詳細は添付をご確認ください。", file: { name: "清掃当番表_12月.xlsx", size: "24KB" }, reads: 22, likes: 3 },
  { id: "p6", author: "m6", ago: "3日前", date: "11/29 17:20", tag: "共有", title: "来年の展示会 出展ブース決定", body: "インテックス大阪 3号館 B-14 に決まりました。いいね投票の結果、ポンプとホイストを前面に出します。", reads: 14, likes: 11 },
];

// ---------------------------------------------------------------- 機工マスター
export type Purchase = { date: string; supplier: string; qty: number; cost: number };
export type Sale = { date: string; customer: string; qty: number; price: number };
export type Product = {
  code: string;
  name: string;
  maker: string;
  category: string;
  unit: string;
  stock: number;
  reorder: number;
  location: string;
  purchases: Purchase[];
  sales: Sale[];
};

export const products: Product[] = [
  {
    code: "100BN45.5", name: "水中ノンクロッグポンプ 5.5kW", maker: "ツルミ", category: "ポンプ", unit: "台", stock: 2, reorder: 1, location: "A-01",
    purchases: [
      { date: "2026-11-18", supplier: "大阪ポンプ販売㈱", qty: 2, cost: 290200 },
      { date: "2026-07-02", supplier: "大阪ポンプ販売㈱", qty: 1, cost: 284500 },
      { date: "2026-02-14", supplier: "大阪ポンプ販売㈱", qty: 1, cost: 279000 },
    ],
    sales: [
      { date: "2026-11-25", customer: "三島パルプ工業㈱", qty: 1, price: 368000 },
      { date: "2026-07-10", customer: "海外 (Alibaba)", qty: 1, price: 392000 },
      { date: "2026-02-20", customer: "新居浜化学㈱", qty: 1, price: 355000 },
    ],
  },
  {
    code: "ER2-010S", name: "電気チェーンブロック 1t 3m揚程", maker: "キトー", category: "ホイスト", unit: "台", stock: 1, reorder: 1, location: "A-04",
    purchases: [
      { date: "2026-10-30", supplier: "西日本機工商事㈱", qty: 2, cost: 186000 },
      { date: "2026-05-12", supplier: "西日本機工商事㈱", qty: 1, cost: 181500 },
    ],
    sales: [
      { date: "2026-11-12", customer: "伊予製作所㈱", qty: 1, price: 232000 },
      { date: "2026-06-03", customer: "東予製紙㈱", qty: 1, price: 228000 },
    ],
  },
  {
    code: "6205ZZ", name: "深溝玉軸受 シールド形", maker: "NSK", category: "ベアリング", unit: "個", stock: 46, reorder: 30, location: "C-12",
    purchases: [
      { date: "2026-11-20", supplier: "四国ベアリング㈱", qty: 50, cost: 410 },
      { date: "2026-09-08", supplier: "四国ベアリング㈱", qty: 50, cost: 398 },
      { date: "2026-06-15", supplier: "四国ベアリング㈱", qty: 100, cost: 385 },
    ],
    sales: [
      { date: "2026-11-28", customer: "東予製紙㈱", qty: 20, price: 620 },
      { date: "2026-11-21", customer: "川之江紙工㈱", qty: 12, price: 640 },
      { date: "2026-10-02", customer: "三島パルプ工業㈱", qty: 30, price: 600 },
    ],
  },
  {
    code: "B-56", name: "Vベルト レッドS2 B形", maker: "バンドー化学", category: "ベルト", unit: "本", stock: 8, reorder: 10, location: "D-03",
    purchases: [
      { date: "2026-10-05", supplier: "瀬戸内資材㈱", qty: 20, cost: 1180 },
      { date: "2026-05-22", supplier: "瀬戸内資材㈱", qty: 20, cost: 1150 },
    ],
    sales: [
      { date: "2026-11-27", customer: "川之江紙工㈱", qty: 6, price: 1780 },
      { date: "2026-11-04", customer: "宇摩運輸㈱", qty: 4, price: 1800 },
    ],
  },
  {
    code: "TC40628", name: "オイルシール TC 40×62×8", maker: "NOK", category: "シール", unit: "個", stock: 120, reorder: 50, location: "C-20",
    purchases: [{ date: "2026-09-30", supplier: "四国ベアリング㈱", qty: 200, cost: 165 }],
    sales: [
      { date: "2026-11-19", customer: "伊予製作所㈱", qty: 40, price: 260 },
      { date: "2026-10-15", customer: "新居浜化学㈱", qty: 40, price: 255 },
    ],
  },
  {
    code: "10K-50A", name: "青銅ゲートバルブ 10K 50A", maker: "キッツ", category: "バルブ", unit: "個", stock: 0, reorder: 2, location: "B-07",
    purchases: [{ date: "2026-08-21", supplier: "西日本機工商事㈱", qty: 4, cost: 12800 }],
    sales: [
      { date: "2026-11-30", customer: "新居浜化学㈱", qty: 2, price: 17900 },
      { date: "2026-09-11", customer: "三島パルプ工業㈱", qty: 2, price: 17500 },
    ],
  },
  {
    code: "THL-2-NV93SV", name: "フルハーネス型 安全帯", maker: "藤井電工", category: "保護具", unit: "式", stock: 6, reorder: 4, location: "E-02",
    purchases: [{ date: "2026-10-12", supplier: "瀬戸内資材㈱", qty: 10, cost: 21500 }],
    sales: [
      { date: "2026-11-08", customer: "宇摩運輸㈱", qty: 4, price: 28800 },
    ],
  },
  {
    code: "AP-12-20", name: "エアーホース 内径12mm 20m", maker: "十川産業", category: "ホース", unit: "巻", stock: 5, reorder: 3, location: "D-11",
    purchases: [{ date: "2026-11-02", supplier: "瀬戸内資材㈱", qty: 6, cost: 6400 }],
    sales: [
      { date: "2026-11-26", customer: "東予製紙㈱", qty: 1, price: 9200 },
    ],
  },
];

export const lastCost = (p: Product) => p.purchases[0]?.cost ?? 0;
export const lastPrice = (p: Product) => p.sales[0]?.price ?? 0;
export const margin = (p: Product) => {
  const c = lastCost(p), s = lastPrice(p);
  return s ? Math.round(((s - c) / s) * 1000) / 10 : 0;
};
export const yen = (n: number) => "¥" + n.toLocaleString("ja-JP");

// ---------------------------------------------------------------- VS Navi (reports & files)
export type Report = {
  id: string;
  author: string;
  date: string;
  kind: "日報" | "週報" | "出張報告" | "訪問報告";
  title: string;
  body: string;
  comments: number;
  read: boolean;
};

export const reports: Report[] = [
  { id: "r1", author: "m4", date: "12/2", kind: "訪問報告", title: "東予製紙 定期訪問", body: "抄紙機 No.3 の減速機ベアリング更新を来月予定。6205ZZ 他 一式の見積依頼あり。", comments: 2, read: false },
  { id: "r2", author: "m8", date: "12/2", kind: "日報", title: "海外案件 見積2件 送付", body: "ツルミ 水中ポンプ 2件（380V/400V 特殊電圧）見積作成。リードタイム約2か月で回答。", comments: 1, read: true },
  { id: "r3", author: "m5", date: "12/1", kind: "日報", title: "ポンプメーカー同行 準備", body: "明日の同行先リスト確定。既設ポンプの型式を事前に確認済み。", comments: 0, read: false },
  { id: "r4", author: "m6", date: "12/1", kind: "出張報告", title: "大阪 展示会会場 下見 (1日目)", body: "3号館 B-14、搬入口から近く導線良好。電源容量を主催者に確認中。", comments: 3, read: false },
  { id: "r5", author: "m3", date: "11/30", kind: "週報", title: "営業部 週報 (11/24〜11/28)", body: "受注 14件 / 見積 22件。冬季キャンペーン目標比 82%。", comments: 4, read: true },
  { id: "r6", author: "m9", date: "11/30", kind: "日報", title: "入荷 12件 / 出荷 9件", body: "Vベルト B-56 在庫が発注点を下回りました。発注依頼済み。", comments: 0, read: true },
];

export type FileItem = { name: string; folder: string; size: string; by: string; date: string };

export const folders = ["見積書", "輸出書類", "営業資料", "社内規程", "展示会"] as const;

export const files: FileItem[] = [
  { name: "Q-261202-2_Tsurumi_100BN45.5.pdf", folder: "見積書", size: "184KB", by: "m8", date: "12/2" },
  { name: "Q-261202-1_Tsurumi_KTZ33.7.pdf", folder: "見積書", size: "181KB", by: "m8", date: "12/2" },
  { name: "東予製紙_ベアリング一式_見積.xlsx", folder: "見積書", size: "36KB", by: "m4", date: "12/2" },
  { name: "Invoice_PL_ベトナム向け_1128.xlsx", folder: "輸出書類", size: "52KB", by: "m8", date: "11/28" },
  { name: "原産地証明_添付リスト.pdf", folder: "輸出書類", size: "96KB", by: "m8", date: "12/1" },
  { name: "ツルミ 総合カタログ (英語版).pdf", folder: "営業資料", size: "38.2MB", by: "m8", date: "12/1" },
  { name: "冬季キャンペーン 提案書.pptx", folder: "営業資料", size: "4.1MB", by: "m3", date: "11/20" },
  { name: "就業規則_2026改定.pdf", folder: "社内規程", size: "820KB", by: "m2", date: "10/01" },
  { name: "経費精算マニュアル.pdf", folder: "社内規程", size: "1.2MB", by: "m7", date: "09/15" },
  { name: "ブース配置案_B-14.pdf", folder: "展示会", size: "2.3MB", by: "m6", date: "11/29" },
  { name: "いいね投票_集計結果.xlsx", folder: "展示会", size: "48KB", by: "m6", date: "11/29" },
];

// ---------------------------------------------------------------- dates (JST)
export const DOW = ["月", "火", "水", "木", "金", "土", "日"];

/** Today in Japan as y/m/d numbers, so server (UTC) and browser agree. */
export function todayJST() {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Monday of the week containing `d` (UTC-based date). */
export function mondayOf(d: Date) {
  const r = new Date(d);
  const wd = (r.getUTCDay() + 6) % 7;
  r.setUTCDate(r.getUTCDate() - wd);
  return r;
}

export const addDays = (d: Date, n: number) => {
  const r = new Date(d);
  r.setUTCDate(r.getUTCDate() + n);
  return r;
};

export const md = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
