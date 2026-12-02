import Link from "next/link";

type Props = {
  title?: string;
  body?: string;
  href?: string;
};

/** Closing call-to-action shared by the inner pages. */
export default function ContactBand({
  title = "まずは、型番ひとつから。",
  body = "製品名、型番、写真など、わかる範囲でお知らせください。",
  href = "/inquiry",
}: Props) {
  return (
    <section className="bg-ai text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20 grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7">
          <h2 className="text-3xl md:text-4xl font-bold leading-tight">{title}</h2>
          <p className="mt-4 text-white/80 leading-loose">{body}</p>
        </div>
        <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-3 lg:items-stretch xl:items-center lg:justify-end">
          <Link
            href={href}
            className="btn-step inline-flex items-center justify-center gap-3 h-14 px-8 bg-kohaku text-white font-bold hover:bg-kohaku-dark"
          >
            アイテムを依頼する
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </Link>
          <a
            href="tel:0896-23-2031"
            className="btn-step inline-flex flex-col items-center justify-center h-14 px-8 border border-white/40 hover:bg-white hover:text-ai"
          >
            <span className="font-num text-xl font-semibold tracking-wide leading-none">0896-23-2031</span>
            <span className="text-[11px] text-current opacity-75 mt-1 leading-none">平日 9:00〜17:00</span>
          </a>
        </div>
      </div>
    </section>
  );
}
