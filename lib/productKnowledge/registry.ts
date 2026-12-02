// ============================================================
// Product knowledge registry + compact prompt renderers
// ============================================================
// To add a category: create lib/productKnowledge/categories/<id>.ts
// exporting a ProductCategoryKnowledge, then import it here and add
// it to `productCategories`. The renderers below stay token-lean so
// the prompt does NOT bloat as the catalog grows — they emit only the
// category menu + attribute cues + keywords, never product slugs.
// ============================================================

import type { ProductCategoryKnowledge } from "./types";
import { greaseNipple } from "./categories/greaseNipple";
import { reliefNipple } from "./categories/reliefNipple";
import { vBelt } from "./categories/vBelt";
import { wedgeBelt } from "./categories/wedgeBelt";
import { ringJoint } from "./categories/ringJoint";
import { weldingCap } from "./categories/weldingCap";
import { hoseBand } from "./categories/hoseBand";
import { socket } from "./categories/socket";

export type { ProductCategoryKnowledge } from "./types";

/** All known product categories. Add new categories here. */
export const productCategories: ProductCategoryKnowledge[] = [
  greaseNipple,
  reliefNipple,
  vBelt,
  wedgeBelt,
  ringJoint,
  weldingCap,
  hoseBand,
  socket,
];

/** Look up a single category by id. */
export function getProductKnowledge(id: string): ProductCategoryKnowledge | undefined {
  return productCategories.find((c) => c.id === id);
}

// ── Renderers (token-lean) ─────────────────────────────────────

function renderAttributes(c: ProductCategoryKnowledge): string {
  if (c.attributes.length === 0) return "";
  const lines: string[] = [];
  for (const a of c.attributes) {
    const opts = a.options
      .map((o) => `${o.label}[${a.determinableByPhoto ? "写真可" : "判別困難"}]→"${o.keyword}"(${o.cue})`)
      .join(" / ");
    lines.push(`  ${a.name}: ${opts}`);
  }
  return lines.join("\n");
}

/**
 * Compact menu of all categories — for the "which category?" decision.
 * One line per category. Used by both routes as a quick index.
 */
export function renderCategoryMenu(): string {
  return productCategories
    .map(
      (c) =>
        `${c.id} | ${c.catalogName}(${c.catalogNameEn}) | メーカー:${c.maker} | 呼び方:${c.aliases.slice(0, 4).join("・")}`
    )
    .join("\n");
}

/**
 * Full knowledge block for the VISION route. Compact: definition,
 * visual signature, attribute cues+keywords, disambiguation. No slugs.
 */
export function renderForVision(): string {
  const blocks = productCategories.map((c) => {
    const attrs = renderAttributes(c);
    const parts = [
      `■ ${c.catalogName}(${c.catalogNameEn}) / ${c.maker}`,
      `  概要:${c.definition}`,
      `  外観:${c.visualSignature}`,
      `  呼び方:${c.aliases.join("・")}`,
      `  検索キーワード(汎用):${c.genericKeyword}`,
    ];
    if (attrs) parts.push(attrs);
    if (c.disambiguation) parts.push(`  区別:${c.disambiguation}`);
    return parts.join("\n");
  });
  return blocks.join("\n\n");
}

/**
 * Leaner block for the TEXT route. Alias→keyword mapping only,
 * since text customers describe products rather than show photos.
 */
export function renderForText(): string {
  const lines = productCategories.map(
    (c) =>
      `■ ${c.catalogName} → キーワード「${c.genericKeyword}」 | 呼び方:${c.aliases.join("・")}`
  );
  return lines.join("\n");
}
