import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import PageHeader from "@/components/PageHeader";
import ContactBand from "@/components/ContactBand";
import Reveal from "@/components/Reveal";

export const metadata: Metadata = {
  title: "サービス | サトー産業",
  description:
    "サトー産業の事業内容。産業資材・設備機器の販売、各種プラント設備の設計・施工、機械装置のメンテナンス・修理、物流・保管業務。",
};

const services = [
  {
    title: "製品販売・調達",
    body: "産業資材・設備機器を、取引メーカーを通じて手配します。型番がわからない部品や廃番品も、調査のうえ該当品・代替品をご提案します。",
    image: { src: "/images/site/bearing-skf.webp", alt: "箱に入ったSKFのベアリング" },
    items: [
      "油圧・空圧機器",
      "切削工具・工作機械",
      "機構部品・搬送機器",
      "測定・検査機器",
      "電気・電子部品",
      "工場設備・環境機器",
    ],
    link: { href: "/inventory", label: "在庫商品を見る" },
  },
  {
    title: "設備の設計・施工",
    body: "各種プラント設備の設計・施工を承ります。設備の更新や入れ替えも、まずはご相談ください。",
    image: { src: "/images/site/cobot.webp", alt: "展示会で動く協働ロボット" },
  },
  {
    title: "メンテナンス・修理",
    body: "機械装置のメンテナンス・修理に対応します。交換部品の特定と手配もあわせてお任せください。",
    image: { src: "/images/site/ujoint.webp", alt: "交換部品のユニバーサルジョイント" },
  },
  {
    title: "物流・保管",
    body: "物流・保管業務も行っています。ご注文の際は在庫と納期を確認のうえご案内します。",
    image: { src: "/images/site/bearing-boxes.webp", alt: "棚に並んだベアリングの在庫" },
  },
];

export default function ServicesPage() {
  return (
    <>
      <PageHeader
        title="サービス"
        crumbs={[{ label: "サービス" }]}
        lead="産業資材・設備機器の販売を軸に、設備の施工、機械のメンテナンス、物流・保管まで。工場の「困った」を、ひとつの窓口で受け止めます。"
        image={{ src: "/images/site/conveyor.webp", alt: "展示会に並ぶ搬送コンベヤ", position: "object-[center_60%]" }}
      />

      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 md:space-y-28">
          {services.map((s, i) => (
            <Reveal
              key={s.title}
              variant="fade-up"
              className="grid lg:grid-cols-12 gap-8 lg:gap-16 items-center"
            >
              <div
                className={`lg:col-span-5 photo-frame relative aspect-[4/3] ${
                  i % 2 === 1 ? "lg:order-2" : ""
                }`}
              >
                <Image
                  src={s.image.src}
                  alt={s.image.alt}
                  fill
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className={`lg:col-span-7 ${i % 2 === 1 ? "lg:order-1" : ""}`}>
                <span className="block w-8 h-[3px] bg-kohaku mb-5" aria-hidden="true" />
                <h2 className="text-2xl md:text-[2.2rem] leading-tight font-bold text-ink">{s.title}</h2>
                <p className="mt-5 text-muted leading-loose max-w-xl">{s.body}</p>

                {s.items && (
                  <ul className="mt-8 grid sm:grid-cols-2 border-t border-line max-w-xl">
                    {s.items.map((item) => (
                      <li key={item} className="py-3 border-b border-line text-ink text-[15px] flex items-center gap-3">
                        <span className="w-1.5 h-1.5 bg-ai shrink-0" aria-hidden="true" />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}

                {s.link && (
                  <Link
                    href={s.link.href}
                    className="group mt-8 inline-flex items-center gap-2 font-bold text-ai"
                  >
                    <span className="link-draw">{s.link.label}</span>
                    <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </Link>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <ContactBand />
    </>
  );
}
