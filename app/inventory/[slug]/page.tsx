import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import {
  getProductBySlug,
  getItemSlugs,
  getModelByCodeForSlug,
} from "@/lib/inventory";
import { getAllStockForSlug } from "@/lib/loadInventory";
import PageHeader from "@/components/PageHeader";
import ContactBand from "@/components/ContactBand";
import StockBadge from "@/components/StockBadge";
import { AddToShiire } from "@/components/shiire/ShiireMode";

export function generateStaticParams() {
  return getItemSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return {};
  return {
    title: `${product.name} | 在庫商品 | サトー産業`,
    description: product.description,
  };
}

// Revalidate periodically so stock numbers refresh from R2.
export const revalidate = 300;

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  // Load per-model stock from R2 (cached). May be empty if R2 is
  // unavailable or no stock entry exists for this product.
  const stockItems = await getAllStockForSlug(slug);
  const stockMap = new Map(stockItems.map((i) => [i.model, i.stock]));
  const hasStockData = stockItems.length > 0;
  const totalStock = stockItems.reduce((sum, i) => sum + i.stock, 0);

  const hasSpecs = !!product.specifications && product.specifications.length > 0;
  const inquiryHref = `/inquiry?subject=${encodeURIComponent("在庫について")}&message=${encodeURIComponent(
    `商品：${product.name}\n\n在庫と納期を確認したいです。`
  )}`;

  return (
    <>
      <PageHeader
        title={product.name}
        crumbs={[{ href: "/inventory", label: "在庫商品" }, { label: product.name }]}
        lead={product.description}
      >
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center h-9 px-4 border border-white/30 text-sm text-white/85">
            {product.category}
          </span>
          <StockBadge
            state={!hasStockData ? "unknown" : totalStock > 0 ? "in" : "out"}
            label={
              !hasStockData
                ? "在庫情報はお問い合わせください"
                : totalStock > 0
                  ? `在庫あり（合計 ${totalStock} 点）`
                  : "在庫切れ"
            }
          />
          {(!product.models || product.models.length === 0) && (
            <AddToShiire slug={slug} model="" name={product.name} maker={product.maker} stock={stockMap.get("")} size="lg" />
          )}
        </div>
      </PageHeader>

      <section className="py-14 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 lg:gap-16">
          {hasSpecs && (
            <div className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start">
              <h2 className="text-xl font-bold text-ink pb-4 border-b-2 border-ink">製品仕様</h2>
              <dl>
                {product.specifications!.map((spec) => (
                  <div
                    key={spec.label}
                    className="grid grid-cols-[7rem_1fr] sm:grid-cols-[9rem_1fr] gap-4 py-3.5 border-b border-line text-[15px]"
                  >
                    <dt className="font-bold text-muted">{spec.label}</dt>
                    <dd className="text-ink">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {product.models && product.models.length > 0 && (
            <div className={hasSpecs ? "lg:col-span-7" : "lg:col-span-12"}>
              <div className="flex items-baseline justify-between pb-4 border-b-2 border-ink">
                <h2 className="text-xl font-bold text-ink">型番一覧</h2>
                <span className="text-sm text-muted">
                  <span className="font-num text-lg font-semibold text-ink">{product.models.length}</span> 型番
                </span>
              </div>
              <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-px bg-line border-x border-b border-line">
                {product.models.map((model) => {
                  const hasDetailPage = getModelByCodeForSlug(model, slug) !== undefined;
                  const stock = stockMap.get(model);
                  const hasStock = hasStockData && stock !== undefined;
                  const inStock = hasStock && (stock as number) > 0;

                  const stockBadge = hasStock ? (
                    <span className={`text-xs font-bold whitespace-nowrap ${inStock ? "text-emerald-700" : "text-kohaku"}`}>
                      {inStock ? `在庫 ${stock}` : "在庫切れ"}
                    </span>
                  ) : null;

                  return (
                    <li key={model} className="bg-white flex items-center">
                      {hasDetailPage ? (
                        <Link
                          href={`/inventory/${slug}/${model}`}
                          className="group flex flex-1 min-w-0 items-center justify-between gap-3 h-full px-4 py-3.5 transition-colors hover:bg-steel"
                        >
                          <span className="font-num text-lg font-semibold tracking-wide text-ink group-hover:text-ai">
                            {model}
                          </span>
                          <span className="flex items-center gap-2">
                            {stockBadge}
                            <svg className="w-4 h-4 text-muted transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />
                            </svg>
                          </span>
                        </Link>
                      ) : (
                        <div className="flex flex-1 min-w-0 items-center justify-between gap-3 h-full px-4 py-3.5">
                          <span className="font-num text-lg font-semibold tracking-wide text-ink">{model}</span>
                          {stockBadge}
                        </div>
                      )}
                      <AddToShiire slug={slug} model={model} name={product.name} maker={product.maker} stock={stock} />
                    </li>
                  );
                })}
              </ul>

              {!hasStockData && (
                <p className="mt-4 text-sm text-muted">在庫数についてはお問い合わせください。</p>
              )}
            </div>
          )}
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
          <Link href="/inventory" className="group inline-flex items-center gap-2 font-bold text-ai">
            <svg className="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m6 6-6-6 6-6" />
            </svg>
            <span className="link-draw">在庫商品一覧に戻る</span>
          </Link>
        </div>
      </section>

      <ContactBand
        title="この商品についてのお問い合わせ"
        body="在庫確認や見積もりなど、お気軽にお問い合わせください。"
        href={inquiryHref}
      />
    </>
  );
}
