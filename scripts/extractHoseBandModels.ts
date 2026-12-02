// Extract hose-band (ホースバンド / クランプバンド) model data directly from the
// two source Excel files in "excel converter (READ ONLY)/".
//
//   112［分類］ﾒｯｷ　ﾎｰｽﾊﾞﾝﾄﾞ.xlsx  → 亜鉛メッキ鋼板 (plated steel)
//   113［分類］SUS　ﾎｰｽﾊﾞﾝﾄﾞ.xlsx   → ステンレス鋼 SUS304
//
// Per HOW TO.txt we ONLY extract the 商品名 (product name) from Excel.
// Specifications (band width, applicable hose OD, material, standard) are
// looked up from the naming pattern + manufacturer / JIS knowledge.
//
// 商品名 pattern: "<material> ﾎｰｽﾊﾞﾝﾄﾞ <min>-<max>    <sizeCode>"
//   e.g. "ﾒｯｷ ﾎｰｽﾊﾞﾝﾄﾞ 8-12    000"  → hose OD 8-12 mm, size code "000"
//
// Output: lib/hoseBandModelsData.ts  (DO NOT hand-edit — regenerate via this script)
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

/** Find the column index whose row-1 header equals `target`. */
function findHeaderCol(ws: ExcelJS.Worksheet, target: string): number {
  const hr = ws.getRow(1);
  for (let c = 1; c <= ws.columnCount; c++) {
    if (cellText(hr.getCell(c)) === target) return c;
  }
  return 0;
}

/** Turn a 商品CD into a URL-safe model code (replace "/" → "-"). */
function toUrlCode(code: string): string {
  return code.replace(/\//g, "-");
}

interface RawRow {
  code: string;
  name: string;
}

async function readRows(filePath: string): Promise<RawRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.getWorksheet("提出用書式");
  if (!ws) throw new Error(`No '提出用書式' sheet in ${filePath}`);

  const codeCol = findHeaderCol(ws, "商品CD");
  const nameCol = findHeaderCol(ws, "商品名");
  if (!codeCol || !nameCol)
    throw new Error(`Missing 商品CD/商品名 columns in ${filePath}`);

  const rows: RawRow[] = [];
  // data starts at row 5 (per EXCEL_EXTRACTOR.md / workbook format)
  for (let r = 5; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const name = cellText(row.getCell(nameCol));
    const code = cellText(row.getCell(codeCol));
    if (name && name.length > 2 && code) {
      rows.push({ code, name });
    }
  }
  return rows;
}

// ── series definition ────────────────────────────────────────

type HoseBandMaterial = "メッキ" | "SUS";

const seriesDef: {
  slug: string;
  name: string;
  material: HoseBandMaterial;
  file: string;
}[] = [
  {
    slug: "hose-band-plated",
    name: "メッキ ホースバンド",
    material: "メッキ",
    file: "112［分類］ﾒｯｷ　ﾎｰｽﾊﾞﾝﾄﾞ.xlsx",
  },
  {
    slug: "hose-band-sus",
    name: "ステンレス(SUS) ホースバンド",
    material: "SUS",
    file: "113［分類］SUS　ﾎｰｽﾊﾞﾝﾄﾞ.xlsx",
  },
];

// ── model build ──────────────────────────────────────────────

interface HoseBandModel {
  urlCode: string;
  code: string;
  material: HoseBandMaterial;
  hoseOdRange: string; // "8-12"
  hoseOdMin: number;
  hoseOdMax: number;
  sizeCode: string; // "000", "M00", "7-1/2" ...
  bandWidthMm: 9 | 12;
  unit: string;
  seriesSlug: string;
}

/** Band width: standard worm-drive hose clamp = 9 mm for small (max OD ≤ 20),
 * 12 mm for larger sizes. (Manufacturer catalog convention for W1/W4 series.) */
function bandWidthFor(maxOd: number): 9 | 12 {
  return maxOd <= 20 ? 9 : 12;
}

function buildModels(
  rows: RawRow[],
  material: HoseBandMaterial,
  slug: string
): HoseBandModel[] {
  return rows.map((row) => {
    // 商品名: "<material> ﾎｰｽﾊﾞﾝﾄﾞ <min>-<max>    <sizeCode>"
    const rangeMatch = row.name.match(/(\d+)\s*-\s*(\d+)/);
    const hoseOdRange = rangeMatch
      ? `${rangeMatch[1]}-${rangeMatch[2]}`
      : "";
    const hoseOdMin = rangeMatch ? parseInt(rangeMatch[1], 10) : 0;
    const hoseOdMax = rangeMatch ? parseInt(rangeMatch[2], 10) : 0;

    // size code = trailing token after the last whitespace block
    const tokens = row.name.split(/\s+/).filter(Boolean);
    const sizeCode = tokens[tokens.length - 1] || row.code;

    return {
      urlCode: toUrlCode(row.code),
      code: row.code,
      material,
      hoseOdRange,
      hoseOdMin,
      hoseOdMax,
      sizeCode,
      bandWidthMm: bandWidthFor(hoseOdMax),
      unit: "ヶ",
      seriesSlug: slug,
    };
  });
}

// ── output ───────────────────────────────────────────────────

async function main() {
  const dir = "excel converter (READ ONLY)";
  const allModels: HoseBandModel[] = [];

  for (const s of seriesDef) {
    const filePath = path.join(dir, s.file);
    console.log(`📖 Reading: ${filePath}`);
    const rows = await readRows(filePath);
    console.log(`   ✅ ${rows.length} rows`);
    allModels.push(...buildModels(rows, s.material, s.slug));
  }

  const seriesLines = seriesDef
    .map(
      (s) =>
        `  { slug: "${s.slug}", name: "${s.name}", material: "${s.material}" }`
    )
    .join(",\n");

  const modelLines = allModels
    .map(
      (m) =>
        `  { urlCode: "${m.urlCode}", code: "${m.code}", material: "${m.material}", hoseOdRange: "${m.hoseOdRange}", hoseOdMin: ${m.hoseOdMin}, hoseOdMax: ${m.hoseOdMax}, sizeCode: "${m.sizeCode}", bandWidthMm: ${m.bandWidthMm}, unit: "${m.unit}", seriesSlug: "${m.seriesSlug}" }`
    )
    .join(",\n");

  const output = `// Auto-generated hose-band (ホースバンド) model data from Excel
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
${seriesLines},
];

export const hoseBandModelData: HoseBandModel[] = [
${modelLines},
];
`;

  const outPath = path.join(process.cwd(), "lib", "hoseBandModelsData.ts");
  fs.writeFileSync(outPath, output, "utf8");
  console.log(`\n✅ Written ${allModels.length} models to ${outPath}`);
  console.log(
    `   メッキ: ${allModels.filter((m) => m.material === "メッキ").length} / SUS: ${allModels.filter((m) => m.material === "SUS").length}`
  );
}

main().catch((err) => {
  console.error("Conversion failed:", err);
  process.exit(1);
});
