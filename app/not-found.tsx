import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ページが見つかりません | サトー産業",
};

export default function NotFound() {
  return (
    <section className="bg-ai-deep text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-36">
        <p className="font-num text-7xl md:text-9xl font-semibold tracking-wide text-white/15 leading-none">404</p>
        <span className="block w-8 h-[3px] bg-kohaku mt-8 mb-6" aria-hidden="true" />
        <h1 className="text-[2rem] md:text-5xl font-black leading-tight">ページが見つかりません</h1>
        <p className="mt-6 max-w-xl text-white/75 leading-loose">
          お探しのページは移動または削除された可能性があります。
          商品をお探しの場合は、在庫商品から検索するか、お気軽にお問い合わせください。
        </p>
        <div className="mt-10 flex flex-col sm:flex-row gap-3">
          <Link
            href="/inventory"
            className="btn-step inline-flex items-center justify-center h-14 px-8 bg-kohaku text-white font-bold hover:bg-kohaku-dark"
          >
            在庫商品を探す
          </Link>
          <Link
            href="/"
            className="btn-step inline-flex items-center justify-center h-14 px-8 border border-white/40 text-white font-bold hover:bg-white/10"
          >
            ホームへ戻る
          </Link>
        </div>
      </div>
    </section>
  );
}
