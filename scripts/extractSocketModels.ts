// Extract SS-steel socket (SS鉄ソケット / ねじ込み式鋼管継手) model data directly
// from the source Excel file in "excel converter (READ ONLY)/".
//
//   91［分類］SS鉄　ｿｹｯﾄ.xlsx  → SS鋼管用ねじ込みソケット（ストレート）
//
// Per HOW TO.txt we ONLY extract the 商品名 from Excel. Specifications
// (nominal size, thread, overall length, JIS standard) come from the naming
// pattern + manufacturer / JIS knowledge (no prices).
//
// 商品名 pattern: "SS 鉄 ｿｹｯﾄ ｽﾄﾚｰﾄﾈｼﾞ   <size>A"
//   e.g. "SS 鉄 ｿｹｯﾄ ｽﾄﾚｰﾄﾈｼﾞ   6A"  → nominal size 6A
//
// Output: lib/socketModelsData.ts  (DO NOT hand-edit — regenerate via this script)
import * as fs from "node:fs";
import * as path from "node:path";
import ExcelJS from "exceljs";

// ── helpers ──────────────────────────────────────────────────

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().split("T")[0];
  if (typeof v === "object") {
    const obj = v as {
      formula?: string;
      result?: unknown;
      richText?: { text: string }[];
      text?: string;
    };
    if (obj.formula !== undefined && obj.result !== undefined) {
      const r = obj.result;
      if (r === null || r === undefined) return "";
      if (typeof r === "object") {
        const rr = r as { text?: string; richText?: { text: string }[] };
        if (rr.text !== undefined) return String(rr.text).trim();
        if (rr.richText !== undefined)
          return rr.richText.map((rt) => rt.text).join("").trim();
        return "";
      }
      return String(r).trim();
    }
    if (obj.richText !== undefined)
      return obj.richText.map((rt) => rt.text).join("").trim();
    if (obj.text !== undefined) return String(obj.text).trim();
  }
  return String(v).trim();
}

function findHeaderCol(ws: ExcelJS.Worksheet, target: string): number {
  const hr = ws.getRow(1);
  for (let c = 1; c <= ws.columnCount; c++) {
    if (cellText(hr.getCell(c)) === target) return c;
  }
  return 0;
}

// ── series & dimension tables ────────────────────────────────
// JIS B 2316 (ねじ込み式鋼管継手) — straight socket dimensions by nominal size.
// Overall length L (mm) and effective thread length (mm) per JIS B 2316,
// for the SS (一般配管用鋼管) straight-socket series.
const socketSeries = [
  { slug: "ss-steel-socket-straight", name: "SS鉄 ソケット ストレート" },
] as const;

const socketDimensions: Record<
  number,
  { overallLengthMm: number; effectiveThreadMm: number }
> = {
  6: { overallLengthMm: 35, effectiveThreadMm: 9 },
  8: { overallLengthMm: 38, effectiveThreadMm: 10 },
  10: { overallLengthMm: 40, effectiveThreadMm: 11 },
  15: { overallLengthMm: 44, effectiveThreadMm: 12 },
  20: { overallLengthMm: 48, effectiveThreadMm: 13 },
  25: { overallLengthMm: 56, effectiveThreadMm: 15 },
  32: { overallLengthMm: 62, effectiveThreadMm: 17 },
  40: { overallLengthMm: 64, effectiveThreadMm: 18 },
  50: { overallLengthMm: 70, effectiveThreadMm: 20 },
  65: { overallLengthMm: 78, effectiveThreadMm: 23 },
  80: { overallLengthMm: 84, effectiveThreadMm: 24 },
  100: { overallLengthMm: 95, effectiveThreadMm: 27 },
  125: { overallLengthMm: 110, effectiveThreadMm: 29 },
  150: { overallLengthMm: 120, effectiveThreadMm: 30 },
};

interface SocketModel {
  urlCode: string;
  code: string;
  nominalSize: string; // "6A"
  nominalSizeA: number; // 6
  overallLengthMm: number;
  effectiveThreadMm: number;
  unit: string;
  seriesSlug: string;
}

async function readSocketModels(filePath: string): Promise<SocketModel[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.getWorksheet("提出用書式");
  if (!ws) throw new Error(`No '提出用書式' sheet in ${filePath}`);

  const codeCol = findHeaderCol(ws, "商品CD");
  const nameCol = findHeaderCol(ws, "商品名");
  if (!codeCol || !nameCol)
    throw new Error(`Missing 商品CD/商品名 columns in ${filePath}`);

  const models: SocketModel[] = [];
  for (let r = 5; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const name = cellText(row.getCell(nameCol));
    const code = cellText(row.getCell(codeCol));
    if (!name || name.length <= 2 || !code) continue;

    // Extract nominal size "<n>A" from the 商品名
    const sizeMatch = name.match(/(\d+)\s*A\b/);
    const nominalSizeA = sizeMatch ? parseInt(sizeMatch[1], 10) : 0;
    if (!nominalSizeA) continue;

    const dims = socketDimensions[nominalSizeA] ?? {
      overallLengthMm: 0,
      effectiveThreadMm: 0,
    };

    models.push({
      urlCode: code.replace(/\//g, "-"),
      code,
      nominalSize: `${nominalSizeA}A`,
      nominalSizeA,
      overallLengthMm: dims.overallLengthMm,
      effectiveThreadMm: dims.effectiveThreadMm,
      unit: "ヶ",
      seriesSlug: socketSeries[0].slug,
    });
  }
  return models;
}
// ── output ───────────────────────────────────────────────────

async function main() {
  const dir = "excel converter (READ ONLY)";
  const file = "91［分類］SS鉄　ｿｹｯﾄ.xlsx";
  const filePath = path.join(dir, file);
  console.log(`📖 Reading: ${filePath}`);
  const models = await readSocketModels(filePath);
  console.log(`   ✅ ${models.length} rows`);

  const seriesLines = socketSeries
    .map((s) => `  { slug: "${s.slug}", name: "${s.name}" }`)
    .join(",\n");

  const modelLines = models
    .map(
      (m) =>
        `  { urlCode: "${m.urlCode}", code: "${m.code}", nominalSize: "${m.nominalSize}", nominalSizeA: ${m.nominalSizeA}, overallLengthMm: ${m.overallLengthMm}, effectiveThreadMm: ${m.effectiveThreadMm}, unit: "${m.unit}", seriesSlug: "${m.seriesSlug}" }`
    )
    .join(",\n");

  const output = `// Auto-generated SS-steel socket model data from Excel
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
${seriesLines},
];

export const socketModelData: SocketModel[] = [
${modelLines},
];
`;

  const outPath = path.join(process.cwd(), "lib", "socketModelsData.ts");
  fs.writeFileSync(outPath, output, "utf8");
  console.log(`\n✅ Written ${models.length} models to ${outPath}`);
}

main().catch((err) => {
  console.error("Conversion failed:", err);
  process.exit(1);
});
