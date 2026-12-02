import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import ContactBand from "@/components/ContactBand";
import Reveal from "@/components/Reveal";

export const metadata: Metadata = {
  title: "会社概要 | サトー産業",
  description:
    "サトー産業（SATOH INDUSTRIES CO., LTD.）の会社概要。愛媛県四国中央市三島宮川1丁目10-19。",
};

const ADDRESS = "愛媛県四国中央市三島宮川1丁目10-19";

// 設立・資本金 are left out until the real figures are confirmed.
const profile: { label: string; value: React.ReactNode }[] = [
  { label: "商号", value: "サトー産業" },
  { label: "英語表記", value: <span className="font-num text-lg tracking-wide">SATOH INDUSTRIES CO., LTD.</span> },
  {
    label: "所在地",
    value: (
      <>
        〒799-0404
        <br />
        {ADDRESS}
      </>
    ),
  },
  { label: "代表者", value: "代表取締役 佐藤 慎介" },
  {
    label: "電話",
    value: (
      <a href="tel:0896-23-2031" className="link-draw font-num text-xl tracking-wide text-ai">
        0896-23-2031
      </a>
    ),
  },
  { label: "FAX", value: <span className="font-num text-xl tracking-wide">0896-24-1065</span> },
  { label: "営業時間", value: "平日 9:00〜17:00（土・日・祝日 休み）" },
  {
    label: "事業内容",
    value: (
      <ul className="space-y-1">
        <li>産業資材・設備機器の販売</li>
        <li>各種プラント設備の設計・施工</li>
        <li>機械装置のメンテナンス・修理</li>
        <li>物流・保管業務</li>
      </ul>
    ),
  },
];

export default function CompanyPage() {
  return (
    <>
      <PageHeader
        title="会社概要"
        crumbs={[{ label: "会社概要" }]}
        lead="愛媛県四国中央市から、工場で使う資材と設備をお届けしています。"
        image={{ src: "/images/site/building-dusk.webp", alt: "夕暮れの社屋と倉庫", position: "object-[center_35%]" }}
      />

      {/* Profile */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-4">
            <h2 className="text-3xl md:text-[2.4rem] leading-tight font-bold text-ink">会社情報</h2>
          </div>
          <Reveal variant="fade-up" className="lg:col-span-8">
            <dl className="border-t border-ink">
              {profile.map((row) => (
                <div
                  key={row.label}
                  className="grid sm:grid-cols-[9rem_1fr] gap-1 sm:gap-6 py-5 border-b border-line"
                >
                  <dt className="text-sm font-bold text-muted sm:pt-1">{row.label}</dt>
                  <dd className="text-ink leading-relaxed">{row.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* Philosophy */}
      <section className="bg-steel py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-4">
            <h2 className="text-3xl md:text-[2.4rem] leading-tight font-bold text-ink">理念</h2>
          </div>
          <div className="lg:col-span-8 grid md:grid-cols-2 gap-px bg-line border border-line">
            <Reveal variant="fade-up" className="bg-white p-8 md:p-10">
              <h3 className="text-lg font-bold text-ink">経営理念</h3>
              <span className="block w-8 h-[3px] bg-kohaku mt-4 mb-6" aria-hidden="true" />
              <p className="text-muted leading-loose">
                私たちサトー産業は、産業の発展とお客様の繁栄に貢献することを使命とし、
                誠実な事業活動を通じて、社会に必要とされる企業を目指します。
                常に清く正しく美しい心で、お客様・取引先・社員と共に成長し続けます。
              </p>
            </Reveal>
            <Reveal variant="fade-up" delay={100} className="bg-white p-8 md:p-10">
              <h3 className="text-lg font-bold text-ink">企業ビジョン</h3>
              <span className="block w-8 h-[3px] bg-kohaku mt-4 mb-6" aria-hidden="true" />
              <p className="text-muted leading-loose">
                お客様に信頼されるパートナーとして、高品質な製品とサービスの提供を通じて、
                お客様の経営課題を解決します。
                変化を恐れず常に挑戦し続け、業界をリードする企業を目指します。
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Access */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-4">
            <h2 className="text-3xl md:text-[2.4rem] leading-tight font-bold text-ink">アクセス</h2>
            <p className="mt-6 text-ink leading-relaxed">
              〒799-0404
              <br />
              {ADDRESS}
            </p>
            <p className="mt-3 text-muted text-sm">JR予讃線「伊予三島駅」より徒歩約10分</p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-8 inline-flex items-center gap-2 font-bold text-ai"
            >
              <span className="link-draw">Google マップで開く</span>
              <svg className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 17 17 7M9 7h8v8" />
              </svg>
            </a>
          </div>
          <div className="lg:col-span-8 relative aspect-[4/3] md:aspect-[16/9] bg-steel border border-line">
            <iframe
              title="サトー産業の所在地"
              src={`https://www.google.com/maps?q=${encodeURIComponent(ADDRESS)}&output=embed`}
              className="absolute inset-0 w-full h-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </section>

      <ContactBand />
    </>
  );
}
