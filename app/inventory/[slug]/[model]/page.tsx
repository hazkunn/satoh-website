import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import {
  getProductBySlug,
  getModelByCode,
  getModelSpecs,
  getProductSlugsWithModels,
  getModelCodesForSlug,
} from "@/lib/inventory";
import { getStockBySlugAndModel } from "@/lib/loadInventory";
import PageHeader from "@/components/PageHeader";
import ContactBand from "@/components/ContactBand";
import StockBadge from "@/components/StockBadge";
import { AddToShiire } from "@/components/shiire/ShiireMode";

export function generateStaticParams() {
  // Generate params for all models (belts + grease nipples) across all product slugs
  const params: { slug: string; model: string }[] = [];
  for (const slug of getProductSlugsWithModels()) {
    for (const code of getModelCodesForSlug(slug)) {
      params.push({ slug, model: code });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; model: string }>;
}): Promise<Metadata> {
  const { slug, model } = await params;
  const product = getProductBySlug(slug);
  const modelData = getModelByCode(model);
  if (!product || !modelData) return {};
  return {
    title: `${modelData.code}（${product.name}） | サトー産業`,
    description: `${product.name} ${modelData.code} の仕様と在庫。在庫確認・お見積もりはお気軽にお問い合わせください。`,
  };
}

// Revalidate periodically so stock numbers refresh from R2.
export const revalidate = 300;

export default async function ModelPage({
  params,
}: {
  params: Promise<{ slug: string; model: string }>;
}) {
  const { slug, model } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const modelData = getModelByCode(model);
  const specs = getModelSpecs(model);

  if (!modelData || !specs) {
    notFound();
  }

  // Load stock for this specific model from R2 (cached).
  // May be undefined if R2 is unavailable or no entry exists.
  const stock = await getStockBySlugAndModel(slug, model);
  const hasStockData = stock !== undefined;
  const inStock = hasStockData && stock > 0;

  // Build description based on model type
  let description: string;
  if ("outerLengthInch" in modelData) {
    // Standard V-belt
    description = `三ツ星（Mitsuboshi）スタンダードVベルト ${modelData.code} の仕様詳細ページです。外周長さ ${modelData.outerLengthInch} インチ（${modelData.outerLengthMm} mm）、${modelData.type}形のVベルトです。JIS K6323 規格適合品。`;
  } else if ("hoseOdRange" in modelData) {
    // Hose band (clamp band)
    const materialDesc = modelData.material === "メッキ" ? "亜鉛メッキ鋼板" : "ステンレス鋼 SUS304";
    description = `汎用品のホースバンド（クランプバンド）${modelData.code} の仕様詳細ページです。材質：${materialDesc}、適合ホース外径 ${modelData.hoseOdRange} mm（${modelData.hoseOdMin}〜${modelData.hoseOdMax} mm）、バンド幅 ${modelData.bandWidthMm} mm。ワームドライブ式でホースを配管・継手に締め付ける金具です。`;
  } else if ("overallLengthMm" in modelData) {
    // SS-steel threaded socket (JIS B 2316)
    description = `汎用品のSS鋼管用ねじ込みソケット ${modelData.code} の仕様詳細ページです。A呼称 ${modelData.nominalSize}、全長 ${modelData.overallLengthMm} mm、有効ねじ長さ ${modelData.effectiveThreadMm} mm。両端PTねじ込み式で同呼び径の鋼管を直管結合する継手です。JIS B 2316準拠。`;
  } else if ("nominalSize" in modelData) {
    // SGP welding cap
    const finishDesc = modelData.finish === "黒" ? "黒（素地）" : "白（溶融亜鉛メッキ）";
    description = `FKK製 SGP突合溶接キャップ ${modelData.code} の仕様詳細ページです。A呼称 ${modelData.nominalSize}（管外径 ${modelData.outerDiameterMm} mm）、仕上げ：${finishDesc}。JIS B 2311準拠、JIS G 3452 SGP鋼管用の突合せ溶接式管継手（キャップ）です。`;
  } else if ("sizeNotation" in modelData) {
    // BC ring joint
    const typeDesc = modelData.type === "片口" ? "片口（片側Rねじ＋片側リング継手）" : "両口（両側リング継手）";
    description = `フローバル（Floral）製 BCリング継手 ${modelData.code} の仕様詳細ページです。形状：${typeDesc}、サイズ表記：${modelData.sizeNotation}、銅管外径 ${modelData.pipeOuterDiameterMm} mm。C3604快削黄銅製、リング玉入りの圧縮式ユニオン継手です。最高使用圧力 3.5 MPa。`;
  } else if ("shape" in modelData) {
    // Grease nipple
    description = `フローバル（Floral）グリスニップル ${modelData.code} の仕様詳細ページです。材質：${modelData.material}、形状：${modelData.shape}、ねじ規格：${modelData.thread}。各種産業機械・自動車・建設機械の潤滑部に最適です。`;
  } else if ("catalogNumber" in modelData && "modelCode" in modelData && "thread" in modelData) {
    // Relief nipple
    description = `フローバル（Floral）製リリーフニップル ${modelData.code} の仕様詳細ページです。材質：黄銅メッキ付、ねじ規格：${modelData.thread}。内部リリーフ弁（設定圧力 0.8±0.4 kg）により過給圧を自動逃がしし、軸受・機械の潤滑系統の過圧を防ぎます。`;
  } else {
    // Wedge V-belt
    description = `三ツ星（Mitsuboshi）狭角Vベルト ${modelData.code} の仕様詳細ページです。外周長さ ${modelData.outerLengthMm} mm、${modelData.type}形の狭角Vベルトです。RMAIP規格準拠品。`;
  }


  return (
    <>
      <PageHeader
        title={modelData.code}
        crumbs={[
          { href: "/inventory", label: "在庫商品" },
          { href: `/inventory/${slug}`, label: product.name },
          { label: modelData.code },
        ]}
        lead={description}
      >
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center h-9 px-4 border border-white/30 text-sm text-white/85">
            {product.maker} — {product.series}
          </span>
          <StockBadge
            state={!hasStockData ? "unknown" : inStock ? "in" : "out"}
            label={!hasStockData ? "在庫情報はお問い合わせください" : inStock ? `在庫 ${stock} 点` : "在庫切れ"}
          />
          <AddToShiire slug={slug} model={modelData.code} name={product.name} maker={product.maker} stock={stock} size="lg" />
        </div>
      </PageHeader>

      <section className="py-14 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-4">
            <h2 className="text-2xl md:text-3xl font-bold text-ink leading-tight">仕様詳細</h2>
            <p className="mt-3 text-muted">{product.name}</p>
            <div className="mt-8 flex flex-col items-start gap-4">
              <Link href={`/inventory/${slug}`} className="group inline-flex items-center gap-2 font-bold text-ai">
                <svg className="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m6 6-6-6 6-6" />
                </svg>
                <span className="link-draw">{product.name} の型番一覧</span>
              </Link>
              <Link href="/inventory" className="text-sm text-muted hover:text-ink">
                <span className="link-draw">在庫商品一覧に戻る</span>
              </Link>
            </div>
          </div>
          <dl className="lg:col-span-8 border-t-2 border-ink">
            {specs.map((spec) => (
              <div
                key={spec.label}
                className="grid grid-cols-[7rem_1fr] sm:grid-cols-[12rem_1fr] gap-4 py-4 border-b border-line text-[15px]"
              >
                <dt className="font-bold text-muted">{spec.label}</dt>
                <dd className="text-ink">{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <ContactBand
        title={`${modelData.code} についてのお問い合わせ`}
        body="在庫確認や見積もりなど、お気軽にお問い合わせください。"
        href={`/inquiry?model=${encodeURIComponent(modelData.code)}`}
      />
    </>
  );
}
