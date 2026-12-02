import type { Metadata } from "next";
import Image from "next/image";
import PageHeader from "@/components/PageHeader";
import ContactBand from "@/components/ContactBand";
import Reveal from "@/components/Reveal";

export const metadata: Metadata = {
  title: "展示会（テクノメッセ） | サトー産業",
  description:
    "愛媛県内の産業技術・製品を紹介する展示会「テクノメッセ」に、サトー産業は毎年出展しています。",
};

const gallery = [
  { src: "/images/site/booth-smc.webp", alt: "SMCブースで説明を聞く来場者", span: "md:col-span-2 md:row-span-2" },
  { src: "/images/site/demo-makita.webp", alt: "電動工具の実演", span: "" },
  { src: "/images/site/booth-koki.webp", alt: "電動工具メーカーのブース", span: "" },
  { src: "/images/site/booth-panels.webp", alt: "制御機器の展示を見る来場者", span: "" },
  { src: "/images/site/cobot.webp", alt: "協働ロボットの展示", span: "" },
];

export default function ExhibitionPage() {
  return (
    <>
      <div className="kohaku-stripe h-2" aria-hidden="true" />
      <PageHeader
        title="テクノメッセ"
        crumbs={[{ label: "展示会" }]}
        lead="愛媛県内の産業技術・製品が集まる展示会「テクノメッセ」に、サトー産業は毎年出展しています。"
        image={{ src: "/images/site/techno-messe.webp", alt: "テクノメッセの会場", position: "object-[center_55%]" }}
      >
        <p className="mt-4 font-num text-sm font-semibold tracking-[0.2em] text-white/60">TECHNO MESSE</p>
      </PageHeader>

      {/* About */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 className="text-3xl md:text-[2.4rem] leading-tight font-bold text-ink">
              工場の困りごとを、
              <br />
              会場で直接ご相談ください。
            </h2>
          </div>
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-px bg-line border border-line">
            <Reveal variant="fade-up" className="bg-white p-8">
              <h3 className="text-lg font-bold text-ink">開催概要</h3>
              <span className="block w-8 h-[3px] bg-kohaku mt-4 mb-5" aria-hidden="true" />
              <p className="text-muted leading-loose">
                テクノメッセは、愛媛県内の産業技術・製品を広く紹介する展示会です。
                サトー産業も毎年出展し、最新の製品情報をご紹介しています。
              </p>
            </Reveal>
            <Reveal variant="fade-up" delay={100} className="bg-white p-8">
              <h3 className="text-lg font-bold text-ink">出展内容</h3>
              <span className="block w-8 h-[3px] bg-kohaku mt-4 mb-5" aria-hidden="true" />
              <p className="text-muted leading-loose">
                制御機器・センサー・電動工具・安全保護具など、幅広い産業資材を展示。
                実際に手に取ってご確認いただけます。
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Gallery */}
      <section className="pb-20 md:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 md:grid-rows-2 gap-2 md:gap-3 md:h-[560px]">
            {gallery.map((g, i) => (
              <div
                key={g.src}
                className={`photo-frame relative ${i === 0 ? "col-span-2 aspect-[3/2] md:aspect-auto" : "aspect-square md:aspect-auto"} ${g.span}`}
              >
                <Image
                  src={g.src}
                  alt={g.alt}
                  fill
                  sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
                  className="object-cover"
                />
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">過去のテクノメッセ会場の様子</p>
        </div>
      </section>

      <ContactBand
        title="展示会で気になった製品も、お気軽に。"
        body="会場でご覧になった製品の見積もりや在庫確認も承ります。"
      />
    </>
  );
}
