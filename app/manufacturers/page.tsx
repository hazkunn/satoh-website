import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import ContactBand from "@/components/ContactBand";
import Reveal from "@/components/Reveal";

export const metadata: Metadata = {
  title: "取引メーカー | サトー産業",
  description: "サトー産業の主な取引メーカー。油圧・空圧機器、切削工具、機構部品、測定機器、電気・電子部品、工場設備。",
};

const manufacturers = [
  {
    category: "油圧・空圧機器",
    companies: [
      "株式会社コガネイ",
      "SMC株式会社",
      "株式会社不二越",
      "カヤバ株式会社",
    ],
  },
  {
    category: "切削工具・工作機械",
    companies: [
      "三菱マテリアル株式会社",
      "株式会社タンガロイ",
      "京セラ株式会社",
      "住友電工ハードメタル株式会社",
    ],
  },
  {
    category: "機構部品・搬送機器",
    companies: [
      "THK株式会社",
      "日本ベアリング株式会社",
      "株式会社ミスミ",
      "椿本チエイン株式会社",
    ],
  },
  {
    category: "測定・検査機器",
    companies: [
      "株式会社ミツトヨ",
      "株式会社東京精密",
      "株式会社小坂研究所",
      "株式会社キーエンス",
    ],
  },
  {
    category: "電気・電子部品",
    companies: [
      "オムロン株式会社",
      "三菱電機株式会社",
      "富士電機株式会社",
      "パナソニック株式会社",
    ],
  },
  {
    category: "工場設備・環境機器",
    companies: [
      "株式会社大気社",
      "株式会社荏原製作所",
      "株式会社日立プラントサービス",
      "ダイキン工業株式会社",
    ],
  },
];

export default function ManufacturersPage() {
  return (
    <>
      <PageHeader
        title="取引メーカー"
        crumbs={[{ label: "取引メーカー" }]}
        lead="国内外のメーカーとの取引を通じて、工場で使う資材・設備機器をお届けしています。"
        image={{ src: "/images/site/booth-overhead.webp", alt: "展示会のメーカーブース", position: "object-center" }}
      />

      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-14">
            {manufacturers.map((group, i) => (
              <Reveal key={group.category} variant="fade-up" delay={(i % 3) * 80}>
                <h2 className="text-lg font-bold text-ink pb-4 border-b-2 border-ink">{group.category}</h2>
                <ul>
                  {group.companies.map((c) => (
                    <li key={c} className="py-3.5 border-b border-line text-ink text-[15px]">
                      {c}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
          <p className="mt-14 text-muted text-sm leading-relaxed">
            ※上記は一例です。掲載のないメーカーの製品も、お気軽にお問い合わせください。
          </p>
        </div>
      </section>

      <ContactBand
        title="メーカーがわからなくても、大丈夫です。"
        body="銘板の写真や使用箇所など、わかる範囲の情報からお探しします。"
      />
    </>
  );
}
