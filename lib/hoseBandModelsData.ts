// Auto-generated hose-band (ホースバンド) model data from Excel
// Source: 112［分類］ﾒｯｷ　ﾎｰｽﾊﾞﾝﾄﾞ.xlsx (亜鉛メッキ鋼板)
//         113［分類］SUS　ﾎｰｽﾊﾞﾝﾄﾞ.xlsx  (ステンレス鋼 SUS304)
// DO NOT hand-edit — regenerate from Excel via scripts/extractHoseBandModels.ts
//
// Per HOW TO.txt: only 商品名 is read from Excel.
// Specifications (band width, applicable hose OD, material, standard) come
// from the naming pattern + manufacturer / JIS knowledge (no prices).

export type HoseBandMaterial = "メッキ" | "SUS";

export interface HoseBandModel {
  /** URL-safe identifier (商品CD with "/" replaced by "-") — unique within the series */
  urlCode: string;
  /** Original product code (商品CD) from Excel */
  code: string;
  /** Material: メッキ (zinc-plated steel) or SUS (stainless SUS304) */
  material: HoseBandMaterial;
  /** Applicable hose outer-diameter range string, e.g. "8-12" (mm) */
  hoseOdRange: string;
  /** Minimum applicable hose OD (mm) */
  hoseOdMin: number;
  /** Maximum applicable hose OD (mm) */
  hoseOdMax: number;
  /** Size code embedded in the 商品名, e.g. "000", "M00", "7-1/2" */
  sizeCode: string;
  /** Band width (mm): 9 for small (max OD ≤ 20), 12 for larger */
  bandWidthMm: 9 | 12;
  /** Unit of sale */
  unit: string;
  /** Series slug this model belongs to */
  seriesSlug: string;
}

export const hoseBandSeries: {
  slug: string;
  name: string;
  material: HoseBandMaterial;
}[] = [
  { slug: "hose-band-plated", name: "メッキ ホースバンド", material: "メッキ" },
  { slug: "hose-band-sus", name: "ステンレス(SUS) ホースバンド", material: "SUS" },
];

export const hoseBandModelData: HoseBandModel[] = [
  { urlCode: "000", code: "000", material: "メッキ", hoseOdRange: "8-12", hoseOdMin: 8, hoseOdMax: 12, sizeCode: "000", bandWidthMm: 9, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "M00", code: "M00", material: "メッキ", hoseOdRange: "10-16", hoseOdMin: 10, hoseOdMax: 16, sizeCode: "M00", bandWidthMm: 9, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "00", code: "00", material: "メッキ", hoseOdRange: "12-20", hoseOdMin: 12, hoseOdMax: 20, sizeCode: "00", bandWidthMm: 9, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "0", code: "0", material: "メッキ", hoseOdRange: "12-22", hoseOdMin: 12, hoseOdMax: 22, sizeCode: "0", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "0X", code: "0X", material: "メッキ", hoseOdRange: "16-25", hoseOdMin: 16, hoseOdMax: 25, sizeCode: "0X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "1A", code: "1A", material: "メッキ", hoseOdRange: "20-32", hoseOdMin: 20, hoseOdMax: 32, sizeCode: "1A", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "1", code: "1", material: "メッキ", hoseOdRange: "23-35", hoseOdMin: 23, hoseOdMax: 35, sizeCode: "1", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "1X", code: "1X", material: "メッキ", hoseOdRange: "25-40", hoseOdMin: 25, hoseOdMax: 40, sizeCode: "1X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "2A", code: "2A", material: "メッキ", hoseOdRange: "32-50", hoseOdMin: 32, hoseOdMax: 50, sizeCode: "2A", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "2X", code: "2X", material: "メッキ", hoseOdRange: "40-60", hoseOdMin: 40, hoseOdMax: 60, sizeCode: "2X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "3", code: "3", material: "メッキ", hoseOdRange: "50-70", hoseOdMin: 50, hoseOdMax: 70, sizeCode: "3", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "3X", code: "3X", material: "メッキ", hoseOdRange: "60-80", hoseOdMin: 60, hoseOdMax: 80, sizeCode: "3X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "4", code: "4", material: "メッキ", hoseOdRange: "70-90", hoseOdMin: 70, hoseOdMax: 90, sizeCode: "4", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "4X", code: "4X", material: "メッキ", hoseOdRange: "80-100", hoseOdMin: 80, hoseOdMax: 100, sizeCode: "4X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "5", code: "5", material: "メッキ", hoseOdRange: "100-120", hoseOdMin: 100, hoseOdMax: 120, sizeCode: "5", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "6", code: "6", material: "メッキ", hoseOdRange: "120-140", hoseOdMin: 120, hoseOdMax: 140, sizeCode: "6", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "6X", code: "6X", material: "メッキ", hoseOdRange: "140-160", hoseOdMin: 140, hoseOdMax: 160, sizeCode: "6X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "7", code: "7", material: "メッキ", hoseOdRange: "150-170", hoseOdMin: 150, hoseOdMax: 170, sizeCode: "7", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "71-2", code: "71/2", material: "メッキ", hoseOdRange: "170-190", hoseOdMin: 170, hoseOdMax: 190, sizeCode: "7-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "81-2", code: "81/2", material: "メッキ", hoseOdRange: "190-210", hoseOdMin: 190, hoseOdMax: 210, sizeCode: "8-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "9", code: "9", material: "メッキ", hoseOdRange: "200-220", hoseOdMin: 200, hoseOdMax: 220, sizeCode: "9", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "91-2", code: "91/2", material: "メッキ", hoseOdRange: "220-240", hoseOdMin: 220, hoseOdMax: 240, sizeCode: "9-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "10", code: "10", material: "メッキ", hoseOdRange: "230-250", hoseOdMin: 230, hoseOdMax: 250, sizeCode: "10", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "101-2", code: "101/2", material: "メッキ", hoseOdRange: "250-270", hoseOdMin: 250, hoseOdMax: 270, sizeCode: "10-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "111-2", code: "111/2", material: "メッキ", hoseOdRange: "270-290", hoseOdMin: 270, hoseOdMax: 290, sizeCode: "11-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "121-2", code: "121/2", material: "メッキ", hoseOdRange: "300-320", hoseOdMin: 300, hoseOdMax: 320, sizeCode: "12-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-plated" },
  { urlCode: "S000", code: "S000", material: "SUS", hoseOdRange: "8-12", hoseOdMin: 8, hoseOdMax: 12, sizeCode: "000", bandWidthMm: 9, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "SM00", code: "SM00", material: "SUS", hoseOdRange: "10-16", hoseOdMin: 10, hoseOdMax: 16, sizeCode: "M00", bandWidthMm: 9, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S00", code: "S00", material: "SUS", hoseOdRange: "12-20", hoseOdMin: 12, hoseOdMax: 20, sizeCode: "00", bandWidthMm: 9, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S0", code: "S0", material: "SUS", hoseOdRange: "12-22", hoseOdMin: 12, hoseOdMax: 22, sizeCode: "0", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S0X", code: "S0X", material: "SUS", hoseOdRange: "16-25", hoseOdMin: 16, hoseOdMax: 25, sizeCode: "0X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S1A", code: "S1A", material: "SUS", hoseOdRange: "20-32", hoseOdMin: 20, hoseOdMax: 32, sizeCode: "1A", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S1", code: "S1", material: "SUS", hoseOdRange: "23-35", hoseOdMin: 23, hoseOdMax: 35, sizeCode: "1", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S1X", code: "S1X", material: "SUS", hoseOdRange: "25-40", hoseOdMin: 25, hoseOdMax: 40, sizeCode: "1X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S2A", code: "S2A", material: "SUS", hoseOdRange: "32-50", hoseOdMin: 32, hoseOdMax: 50, sizeCode: "2A", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S2X", code: "S2X", material: "SUS", hoseOdRange: "40-60", hoseOdMin: 40, hoseOdMax: 60, sizeCode: "2X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S3", code: "S3", material: "SUS", hoseOdRange: "50-70", hoseOdMin: 50, hoseOdMax: 70, sizeCode: "3", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S3X", code: "S3X", material: "SUS", hoseOdRange: "60-80", hoseOdMin: 60, hoseOdMax: 80, sizeCode: "3X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S4", code: "S4", material: "SUS", hoseOdRange: "70-90", hoseOdMin: 70, hoseOdMax: 90, sizeCode: "4", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S4X", code: "S4X", material: "SUS", hoseOdRange: "80-100", hoseOdMin: 80, hoseOdMax: 100, sizeCode: "4X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S5", code: "S5", material: "SUS", hoseOdRange: "100-120", hoseOdMin: 100, hoseOdMax: 120, sizeCode: "5", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S6", code: "S6", material: "SUS", hoseOdRange: "120-140", hoseOdMin: 120, hoseOdMax: 140, sizeCode: "6", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S6X", code: "S6X", material: "SUS", hoseOdRange: "140-160", hoseOdMin: 140, hoseOdMax: 160, sizeCode: "6X", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S7", code: "S7", material: "SUS", hoseOdRange: "150-170", hoseOdMin: 150, hoseOdMax: 170, sizeCode: "7", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S71-2", code: "S71/2", material: "SUS", hoseOdRange: "170-190", hoseOdMin: 170, hoseOdMax: 190, sizeCode: "7-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S81-2", code: "S81/2", material: "SUS", hoseOdRange: "190-210", hoseOdMin: 190, hoseOdMax: 210, sizeCode: "8-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S9", code: "S9", material: "SUS", hoseOdRange: "200-220", hoseOdMin: 200, hoseOdMax: 220, sizeCode: "9", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S91-2", code: "S91/2", material: "SUS", hoseOdRange: "220-240", hoseOdMin: 220, hoseOdMax: 240, sizeCode: "9-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S10", code: "S10", material: "SUS", hoseOdRange: "230-250", hoseOdMin: 230, hoseOdMax: 250, sizeCode: "10", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S101-2", code: "S101/2", material: "SUS", hoseOdRange: "250-270", hoseOdMin: 250, hoseOdMax: 270, sizeCode: "10-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S111-2", code: "S111/2", material: "SUS", hoseOdRange: "270-290", hoseOdMin: 270, hoseOdMax: 290, sizeCode: "11-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
  { urlCode: "S121-2", code: "S121/2", material: "SUS", hoseOdRange: "300-320", hoseOdMin: 300, hoseOdMax: 320, sizeCode: "12-1/2", bandWidthMm: 12, unit: "ヶ", seriesSlug: "hose-band-sus" },
];
