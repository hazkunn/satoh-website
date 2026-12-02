"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { getAllCategories } from "@/lib/inventory";
import PageHeader from "@/components/PageHeader";
import ContactBand from "@/components/ContactBand";

const inventoryData = getAllCategories();

export default function InventoryPage() {
  return (
    <Suspense fallback={null}>
      <InventoryContent />
    </Suspense>
  );
}

function InventoryContent() {
  const searchParams = useSearchParams();
  const urlSearch = (searchParams.get("search") || "").trim();

  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [lastUrlSearch, setLastUrlSearch] = useState(urlSearch);

  // Adjust state during render when the ?search= URL param changes
  // (e.g. when the AI assistant redirects to /inventory?search=...).
  // This re-renders without cascading, and typing in the box is preserved
  // because it doesn't modify the URL param.
  if (lastUrlSearch !== urlSearch) {
    setLastUrlSearch(urlSearch);
    setSearchQuery(urlSearch);
  }

  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set());
  const [openSubCategories, setOpenSubCategories] = useState<Set<string>>(new Set());
  const [openProductTypes, setOpenProductTypes] = useState<Set<string>>(new Set());
  const [openBrands, setOpenBrands] = useState<Set<string>>(new Set());

  const toggle = (set: Set<string>, key: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setter(next);
  };

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) {
      return { categories: inventoryData, totalResults: 0, searching: false };
    }

    // Token-based search: split the query on whitespace and match if ANY
    // token is found (substring) in the target text. This lets a user search
    // "グリスニップル ボタンヘッド" and still hit "フローバル グリスニップル
    // ステンレス ボタンヘッド" even though the words are not contiguous.
    const tokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/[\s,、]+/)
      .filter(Boolean);
    if (tokens.length === 0) {
      return { categories: inventoryData, totalResults: 0, searching: false };
    }
    const matchAny = (text: string): boolean => {
      const t = text.toLowerCase();
      return tokens.some((tok) => t.includes(tok));
    };
    const matchAll = (text: string): boolean => {
      const t = text.toLowerCase();
      return tokens.every((tok) => t.includes(tok));
    };

    const matched = inventoryData
      .map((cat) => {
        // Category matches if it contains ALL tokens anywhere in its text,
        // OR (for a single token) the usual substring match.
        const catText = `${cat.category} ${cat.description}`;
        const catMatch = tokens.length > 1 ? matchAll(catText) : matchAny(catText);

        const matchedSubs = cat.subCategories
          .map((sub) => {
            const subText = `${sub.subCategory} ${sub.description}`;
            const subMatch = tokens.length > 1 ? matchAll(subText) : matchAny(subText);

            const matchedPTs = sub.productTypes
              .map((pt) => {
                const ptText = `${pt.productType} ${pt.description}`;
                const ptMatch = tokens.length > 1 ? matchAll(ptText) : matchAny(ptText);

                const matchedBrands = pt.brands
                  .map((br) => {
                    const brandText = `${br.brand} ${br.description}`;
                    const brandMatch =
                      tokens.length > 1 ? matchAll(brandText) : matchAny(brandText);
                    // A series matches if it contains ALL tokens (so
                    // "グリスニップル ボタンヘッド" matches a series whose
                    // name includes both words, even non-contiguously).
                    const matchedSeries = br.series.filter(
                      (item) => matchAll(`${item.name} ${item.series}`)
                    );
                    return { br, brandMatch, matchedSeries };
                  })
                  .filter((x) => x.brandMatch || x.matchedSeries.length > 0)
                  .map(({ br, matchedSeries }) => ({ ...br, series: matchedSeries }));

                return { pt, ptMatch, matchedBrands };
              })
              .filter((x) => x.ptMatch || x.matchedBrands.length > 0)
              .map(({ pt, matchedBrands }) => ({ ...pt, brands: matchedBrands }));

            return { sub, subMatch, matchedPTs };
          })
          .filter((x) => x.subMatch || x.matchedPTs.length > 0)
          .map(({ sub, matchedPTs }) => ({ ...sub, productTypes: matchedPTs }));

        return { cat, catMatch, matchedSubs };
      })
      .filter((x) => x.catMatch || x.matchedSubs.length > 0)
      .map(({ cat, matchedSubs }) => ({ ...cat, subCategories: matchedSubs }));

    const totalResults = matched.reduce(
      (sum, c) =>
        sum +
        c.subCategories.reduce(
          (ss, sub) =>
            ss +
            sub.productTypes.reduce(
              (ps, pt) =>
                ps + pt.brands.reduce((bs, br) => bs + br.series.length, 0),
              0
            ),
          0
        ),
      0
    );

    return { categories: matched, totalResults, searching: true };
  }, [searchQuery]);

  // When searching, auto-expand all nodes
  const isSearching = filtered.searching;

  return (
    <>
      <PageHeader
        title="在庫商品"
        crumbs={[{ label: "在庫商品" }]}
        lead="商品名・カテゴリ・メーカー・型番で検索できます。掲載のない商品も、お気軽にお問い合わせください。"
      >
        <div className="mt-10 max-w-2xl">
          <label htmlFor="search" className="sr-only">
            在庫を検索
          </label>
          <div className="relative">
            <svg
              className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              id="search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="例：三ツ星、Vベルト、A形"
              className="w-full h-16 pl-14 pr-12 bg-white text-ink text-lg placeholder:text-muted/70 outline-none focus:ring-2 focus:ring-kohaku [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
                aria-label="検索をクリア"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </PageHeader>

      <section className="py-14 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Search Results Info */}
          {isSearching && (
            <div className="mb-6" aria-live="polite">
              <p className="text-muted">
                「
                <span className="font-bold text-ink">
                  {searchQuery.trim()}
                </span>
                」の検索結果：
                <span className="font-num text-xl font-semibold text-ink">
                  {filtered.totalResults}
                </span>{" "}
                件
                {filtered.totalResults === 0 &&
                  " — 該当する商品が見つかりませんでした。"}
              </p>
            </div>
          )}

          {/* Inventory — Collapsible Category → Sub → ProductType → Brand → Series */}
          <div className="border-t-2 border-ink">
            {filtered.categories.map((cat) => {
              const catKey = cat.category;
              const catOpen = isSearching || openCategories.has(catKey);
              const hasContent = cat.subCategories.length > 0;

              return (
                <div
                  key={catKey}
                  className="border-b border-line"
                >
                  {/* Category Header (clickable) */}
                  <button
                    onClick={() =>
                      hasContent &&
                      toggle(openCategories, catKey, setOpenCategories)
                    }
                    aria-expanded={hasContent ? catOpen : undefined}
                    className={`w-full flex items-center justify-between gap-4 px-2 sm:px-4 py-5 ${
                      hasContent ? "hover:bg-steel cursor-pointer" : "cursor-default"
                    } transition-colors`}
                  >
                    <div className="text-left">
                      <h2 className="text-lg md:text-xl font-bold text-ink">
                        {cat.category}
                      </h2>
                      <p className="text-muted text-sm mt-1">
                        {cat.description}
                      </p>
                    </div>
                    {hasContent && (
                      <svg
                        className={`w-5 h-5 text-muted transition-transform ${
                          catOpen ? "rotate-180" : ""
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    )}
                  </button>

                  {/* SubCategories */}
                  {catOpen && hasContent && (
                    <div className="border-t border-line bg-steel/60">
                      {cat.subCategories.map((sub) => {
                        const subKey = `${catKey} > ${sub.subCategory}`;
                        const subOpen = isSearching || openSubCategories.has(subKey);
                        const hasPTs = sub.productTypes.length > 0;

                        return (
                          <div key={subKey} className="border-b border-line last:border-b-0">
                            <button
                              onClick={() =>
                                hasPTs &&
                                toggle(openSubCategories, subKey, setOpenSubCategories)
                              }
                              className={`w-full flex items-center justify-between px-6 py-3 pl-6 sm:pl-10 ${
                                hasPTs ? "hover:bg-white cursor-pointer" : "cursor-default"
                              } transition-colors`}
                            >
                              <div className="text-left">
                                <h3 className="text-base font-bold text-ink">
                                  {sub.subCategory}
                                </h3>
                                <p className="text-muted text-xs mt-0.5">
                                  {sub.description}
                                </p>
                              </div>
                              {hasPTs && (
                                <svg
                                  className={`w-4 h-4 text-muted transition-transform ${
                                    subOpen ? "rotate-180" : ""
                                  }`}
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 9l-7 7-7-7"
                                  />
                                </svg>
                              )}
                            </button>

                            {/* ProductTypes */}
                            {subOpen && hasPTs && (
                              <div>
                                {sub.productTypes.map((pt) => {
                                  const ptKey = `${subKey} > ${pt.productType}`;
                                  const ptOpen = isSearching || openProductTypes.has(ptKey);
                                  const hasBrands = pt.brands.length > 0;

                                  return (
                                    <div key={ptKey} className="border-t border-line/70">
                                      <button
                                        onClick={() =>
                                          hasBrands &&
                                          toggle(openProductTypes, ptKey, setOpenProductTypes)
                                        }
                                        className={`w-full flex items-center justify-between px-6 py-2.5 pl-10 sm:pl-16 ${
                                          hasBrands ? "hover:bg-white cursor-pointer" : "cursor-default"
                                        } transition-colors`}
                                      >
                                        <div className="text-left">
                                          <span className="text-sm font-medium text-ink">
                                            {pt.productType}
                                          </span>
                                          <span className="text-muted text-xs ml-3">
                                            {pt.description}
                                          </span>
                                        </div>
                                        {hasBrands && (
                                          <svg
                                            className={`w-4 h-4 text-muted transition-transform ${
                                              ptOpen ? "rotate-180" : ""
                                            }`}
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                          >
                                            <path
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              strokeWidth={2}
                                              d="M19 9l-7 7-7-7"
                                            />
                                          </svg>
                                        )}
                                      </button>

                                      {/* Brands */}
                                      {ptOpen && hasBrands && (
                                        <div>
                                          {pt.brands.map((br) => {
                                            const brKey = `${ptKey} > ${br.brand}`;
                                            const brOpen = isSearching || openBrands.has(brKey);
                                            const hasSeries = br.series.length > 0;

                                            return (
                                              <div key={brKey} className="border-t border-line/70">
                                                <button
                                                  onClick={() =>
                                                    hasSeries &&
                                                    toggle(openBrands, brKey, setOpenBrands)
                                                  }
                                                  className={`w-full flex items-center justify-between px-6 py-2 pl-14 sm:pl-24 ${
                                                    hasSeries ? "hover:bg-white cursor-pointer" : "cursor-default"
                                                  } transition-colors`}
                                                >
                                                  <div className="text-left">
                                                    <span className="text-sm font-medium text-ink">
                                                      {br.brand}
                                                    </span>
                                                    <span className="text-muted text-xs ml-3">
                                                      {br.description}
                                                    </span>
                                                  </div>
                                                  {hasSeries && (
                                                    <svg
                                                      className={`w-4 h-4 text-muted transition-transform ${
                                                        brOpen ? "rotate-180" : ""
                                                      }`}
                                                      fill="none"
                                                      viewBox="0 0 24 24"
                                                      stroke="currentColor"
                                                    >
                                                      <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M19 9l-7 7-7-7"
                                                      />
                                                    </svg>
                                                  )}
                                                </button>

                                                {/* Series (leaf items) — photo cards */}
                                                {brOpen && hasSeries && (
                                                  <div className="px-4 sm:px-6 py-4 pl-6 sm:pl-32">
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                                                      {br.series.map((item) => {
                                                        const hlTokens = searchQuery
                                                          .trim()
                                                          .toLowerCase()
                                                          .split(/[\s,、]+/)
                                                          .filter(Boolean);
                                                        const itemText = `${item.name} ${item.series}`.toLowerCase();
                                                        const isHighlighted =
                                                          isSearching &&
                                                          hlTokens.length > 0 &&
                                                          hlTokens.every((tok) => itemText.includes(tok));
                                                        return (
                                                          <Link
                                                            key={item.slug}
                                                            href={`/inventory/${item.slug}`}
                                                            className={`group block border p-3 text-center bg-white transition-colors duration-200 ${
                                                              isHighlighted
                                                                ? "border-kohaku ring-1 ring-kohaku"
                                                                : "border-line hover:border-ai"
                                                            }`}
                                                          >
                                                            <div className="mx-auto aspect-square w-full max-w-[140px] overflow-hidden bg-steel">
                                                              {item.photoUrl ? (
                                                                // eslint-disable-next-line @next/next/no-img-element -- served via /api/files redirect to R2 (dynamic host); next/image can't optimize it
                                                                <img
                                                                  src={item.photoUrl}
                                                                  alt={item.name}
                                                                  loading="lazy"
                                                                  className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                                                                />
                                                              ) : (
                                                                <div className="flex h-full w-full items-center justify-center">
                                                                  <svg
                                                                    className="h-10 w-10 text-line"
                                                                    fill="none"
                                                                    viewBox="0 0 24 24"
                                                                    stroke="currentColor"
                                                                  >
                                                                    <path
                                                                      strokeLinecap="round"
                                                                      strokeLinejoin="round"
                                                                      strokeWidth={1.5}
                                                                      d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
                                                                    />
                                                                  </svg>
                                                                </div>
                                                              )}
                                                            </div>
                                                            <p className="mt-2 text-xs sm:text-sm font-bold text-ink leading-snug group-hover:text-ai transition-colors">
                                                              {item.name}
                                                            </p>
                                                            <p className="text-muted text-[10px] sm:text-xs mt-0.5">
                                                              {item.series}
                                                            </p>
                                                          </Link>
                                                        );
                                                      })}
                                                    </div>
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* No Results */}
          {isSearching && filtered.totalResults === 0 && (
            <div className="mt-10 border border-line bg-steel p-8 md:p-12">
              <p className="text-xl font-bold text-ink">お探しの商品は、まだ掲載されていないかもしれません。</p>
              <p className="mt-3 text-muted leading-relaxed">
                掲載品は在庫の一部です。型番や写真をお送りいただければ、お調べします。
              </p>
              <Link
                href={`/inquiry?subject=${encodeURIComponent("アイテムの調査・手配")}&message=${encodeURIComponent(`探している商品：${searchQuery.trim()}`)}`}
                className="btn-step mt-6 inline-flex items-center justify-center gap-3 h-12 px-7 bg-kohaku text-white font-bold hover:bg-kohaku-dark"
              >
                この商品を探してもらう
              </Link>
            </div>
          )}

          {/* Note */}
          <div className="mt-12 border-l-[3px] border-ai pl-5 py-1">
            <p className="font-bold text-ink">ご注意ください</p>
            <p className="mt-2 text-muted text-sm leading-relaxed max-w-3xl">
              上記は在庫品の一部です。全ての在庫品を掲載しているわけではございません。
              最新の在庫状況や掲載以外の商品については、お気軽にお問い合わせください。
              また、在庫状況は変動するため、ご注文の際は在庫確認をお願いいたします。
            </p>
          </div>
        </div>
      </section>

      <ContactBand
        title="在庫・納期のお問い合わせ"
        body="商品の在庫確認や納期については、お電話またはお問い合わせフォームよりご連絡ください。"
      />
    </>
  );
}
