// Auto-generated SS-steel socket model data from Excel
// Source: 91［分類］SS鉄　ｿｹｯﾄ.xlsx (SS鋼管用ねじ込みソケット / ストレート)
// DO NOT hand-edit — regenerate from Excel via scripts/extractSocketModels.ts
//
// Per HOW TO.txt: only 商品名 is read from Excel.
// Dimensions (overall length, effective thread length) per JIS B 2316
// (ねじ込み式鋼管継手) by nominal size (no prices).

export interface SocketModel {
  /** URL-safe identifier (商品CD with "/" replaced by "-") — unique within the series */
  urlCode: string;
  /** Original product code (商品CD) from Excel */
  code: string;
  /** Nominal size string, e.g. "6A", "150A" */
  nominalSize: string;
  /** Nominal size as integer (6, 8, 10, ..., 150) */
  nominalSizeA: number;
  /** Overall length L (mm) per JIS B 2316 */
  overallLengthMm: number;
  /** Effective thread length (mm) per JIS B 2316 */
  effectiveThreadMm: number;
  /** Unit of sale */
  unit: string;
  /** Series slug this model belongs to */
  seriesSlug: string;
}

export const socketSeries: {
  slug: string;
  name: string;
}[] = [
  { slug: "ss-steel-socket-straight", name: "SS鉄 ソケット ストレート" },
];

export const socketModelData: SocketModel[] = [
  { urlCode: "SSS6", code: "SSS6", nominalSize: "6A", nominalSizeA: 6, overallLengthMm: 35, effectiveThreadMm: 9, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS8", code: "SSS8", nominalSize: "8A", nominalSizeA: 8, overallLengthMm: 38, effectiveThreadMm: 10, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS10", code: "SSS10", nominalSize: "10A", nominalSizeA: 10, overallLengthMm: 40, effectiveThreadMm: 11, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS15", code: "SSS15", nominalSize: "15A", nominalSizeA: 15, overallLengthMm: 44, effectiveThreadMm: 12, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS20", code: "SSS20", nominalSize: "20A", nominalSizeA: 20, overallLengthMm: 48, effectiveThreadMm: 13, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS25", code: "SSS25", nominalSize: "25A", nominalSizeA: 25, overallLengthMm: 56, effectiveThreadMm: 15, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS32", code: "SSS32", nominalSize: "32A", nominalSizeA: 32, overallLengthMm: 62, effectiveThreadMm: 17, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS40", code: "SSS40", nominalSize: "40A", nominalSizeA: 40, overallLengthMm: 64, effectiveThreadMm: 18, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS50", code: "SSS50", nominalSize: "50A", nominalSizeA: 50, overallLengthMm: 70, effectiveThreadMm: 20, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS65", code: "SSS65", nominalSize: "65A", nominalSizeA: 65, overallLengthMm: 78, effectiveThreadMm: 23, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS80", code: "SSS80", nominalSize: "80A", nominalSizeA: 80, overallLengthMm: 84, effectiveThreadMm: 24, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS100", code: "SSS100", nominalSize: "100A", nominalSizeA: 100, overallLengthMm: 95, effectiveThreadMm: 27, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS125", code: "SSS125", nominalSize: "125A", nominalSizeA: 125, overallLengthMm: 110, effectiveThreadMm: 29, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
  { urlCode: "SSS150", code: "SSS150", nominalSize: "150A", nominalSizeA: 150, overallLengthMm: 120, effectiveThreadMm: 30, unit: "ヶ", seriesSlug: "ss-steel-socket-straight" },
];
