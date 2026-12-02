import { NextRequest, NextResponse } from "next/server";
import { getSearchIndexAsync } from "@/lib/inventory";

export type SearchResult = {
  name: string;
  slug: string;
  category: string;
  url: string;
  matchType: "name" | "model" | "spec" | "category" | "brand";
  snippet: string;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    if (!query || typeof query !== "string") {
      return NextResponse.json(
        { error: "query string is required" },
        { status: 400 }
      );
    }

    const raw = query.toLowerCase().trim();
    if (!raw) {
      return NextResponse.json({ results: [] });
    }

    // Token-based search: split on whitespace/commas. A product matches a
    // field when ALL tokens appear as substrings somewhere in that field's
    // text (non-contiguous OK). This lets "グリスニップル ボタンヘッド" match
    // "フローバル グリスニップル ステンレス ボタンヘッド". For a single token
    // we keep the original bidirectional includes() behaviour so short
    // queries like "A形" still match broadly.
    const tokens = raw.split(/[\s,、]+/).filter(Boolean);
    const allTokens = (text: string): boolean => tokens.every((tok) => text.includes(tok));
    const biIncludes = (text: string): boolean => text.includes(raw) || raw.includes(text);

    // Use precomputed index (single pass, O(n) per search)
    const { products, brands } = await getSearchIndexAsync();
    const results: SearchResult[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      if (seen.has(p.slug)) continue;

      const nameHit = tokens.length > 1 ? allTokens(p.nameLower) : biIncludes(p.nameLower);

      // 1. Match product name
      if (nameHit) {
        seen.add(p.slug);
        results.push({
          name: p.name,
          slug: p.slug,
          category: p.category,
          url: p.url,
          matchType: "name",
          snippet: p.name,
        });
        continue;
      }

      // 2. Match category
      if (tokens.length > 1 ? allTokens(p.categoryLower) : biIncludes(p.categoryLower)) {
        seen.add(p.slug);
        results.push({
          name: p.name,
          slug: p.slug,
          category: p.category,
          url: p.url,
          matchType: "category",
          snippet: `カテゴリ: ${p.category}`,
        });
        continue;
      }

      // 2b. Match maker
      if (tokens.length > 1 ? allTokens(p.makerLower) : biIncludes(p.makerLower)) {
        seen.add(p.slug);
        results.push({
          name: p.name,
          slug: p.slug,
          category: p.category,
          url: p.url,
          matchType: "brand",
          snippet: `メーカー: ${p.maker}`,
        });
        continue;
      }

      // 2c. Match series
      if (tokens.length > 1 ? allTokens(p.seriesLower) : biIncludes(p.seriesLower)) {
        seen.add(p.slug);
        results.push({
          name: p.name,
          slug: p.slug,
          category: p.category,
          url: p.url,
          matchType: "name",
          snippet: `シリーズ: ${p.series}`,
        });
        continue;
      }

      // 3. Match model numbers
      let matched = false;
      for (let mi = 0; mi < p.modelsLower.length; mi++) {
        const m = p.modelsLower[mi];
        if (tokens.length > 1 ? allTokens(m) : biIncludes(m)) {
          seen.add(p.slug);
          results.push({
            name: p.name,
            slug: p.slug,
            category: p.category,
            url: p.url,
            matchType: "model",
            snippet: `型番: ${p.models[mi]}`,
          });
          matched = true;
          break;
        }
      }
      if (matched) continue;

      // 4. Match specifications
      for (const s of p.specs) {
        const lab = s.label.toLowerCase();
        const val = s.value.toLowerCase();
        const labHit = tokens.length > 1 ? allTokens(lab) : biIncludes(lab);
        const valHit = tokens.length > 1 ? allTokens(val) : biIncludes(val);
        if (labHit || valHit) {
          seen.add(p.slug);
          results.push({
            name: p.name,
            slug: p.slug,
            category: p.category,
            url: p.url,
            matchType: "spec",
            snippet: `${s.label}: ${s.value}`,
          });
          matched = true;
          break;
        }
      }
      if (matched) continue;

      // 5. Match description
      if (tokens.length > 1 ? allTokens(p.descriptionLower) : p.descriptionLower.includes(raw)) {
        seen.add(p.slug);
        results.push({
          name: p.name,
          slug: p.slug,
          category: p.category,
          url: p.url,
          matchType: "name",
          snippet: p.description.substring(0, 100),
        });
      }
    }

    // 6. Brand search (pre-indexed)
    for (const b of brands) {
      const p = products[b.productIdx];
      if (seen.has(p.slug)) continue;
      if (tokens.length > 1 ? allTokens(b.brandLower) : biIncludes(b.brandLower)) {
        seen.add(p.slug);
        results.push({
          name: p.name,
          slug: p.slug,
          category: p.category,
          url: p.url,
          matchType: "brand",
          snippet: `対応メーカー: ${b.brandValue}`,
        });
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json(
      { error: "Failed to process search" },
      { status: 500 }
    );
  }
}