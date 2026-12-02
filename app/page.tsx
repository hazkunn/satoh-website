import Link from "next/link";
import Image from "next/image";

const steps = [
  {
    title: "アイテムをお知らせください",
    body: "製品名、型番、写真など、わかる範囲で構いません。銘板が読めなくても大丈夫です。",
  },
  {
    title: "専門スタッフが調査します",
    body: "取引ネットワークと専門知識で、該当品・後継機種・互換品を探します。",
  },
  {
    title: "最適な製品をご提案します",
    body: "純正品・互換品・代替品から、予算と納期に合わせて複数の選択肢をご提示します。",
  },
  {
    title: "手配から納品まで代行します",
    body: "ご承認後は発注・手配・納品まで一貫して対応。アフターフォローも承ります。",
  },
];

const categories = [
  { label: "電気・電子部品", items: "制御機器・センサー・スイッチ・電源" },
  { label: "機械・駆動部品", items: "モーター・減速機・ベアリング・ポンプ" },
  { label: "空圧・油圧機器", items: "シリンダー・バルブ・フィルタ・ホース" },
  { label: "配管・バルブ", items: "各種バルブ・継手・フランジ・パッキン" },
  { label: "安全・保護具", items: "ヘルメット・保護メガネ・作業服・手袋" },
  { label: "測定・計測機器", items: "温度計・圧力計・流量計・各種メーター" },
  { label: "工具・作業用品", items: "電動工具・ハンドツール・溶接用品" },
  { label: "工場設備", items: "搬送機器・産業用ロボット・エアコン" },
];

const strengths = [
  {
    label: "取引メーカー",
    body: "国内外のメーカーとの取引ネットワークで、特殊品・廃番品も調査します。",
    href: "/manufacturers",
  },
  {
    label: "代替品のご提案",
    body: "スペックと互換性を確認し、廃番品の代替をご提案します。",
    href: "/services",
  },
  {
    label: "在庫商品",
    body: "在庫商品はサイトから検索できます。",
    href: "/inventory",
  },
];

function Arrow({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      {/* ===== HERO ===== */}
      <section className="relative isolate bg-ai-deep text-white overflow-hidden">
        <Image
          src="/images/site/hero-hall.webp"
          alt="テクノメッセ会場を上から見た様子"
          fill
          preload
          sizes="100vw"
          className="object-cover -z-10"
        />
        <div className="absolute inset-0 -z-10 bg-ai-deep/70 md:bg-transparent md:bg-[linear-gradient(90deg,rgba(17,27,48,0.94)_0%,rgba(17,27,48,0.8)_50%,rgba(17,27,48,0.25)_100%)]" aria-hidden="true" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[calc(100svh-64px)] md:min-h-[min(calc(100svh-72px),820px)] flex flex-col justify-center py-20">
          <div className="enter max-w-3xl">
            <p className="text-white/80 text-sm md:text-base font-medium tracking-[0.08em] mb-6">
              愛媛県四国中央市の産業資材商社
            </p>
            <h1 className="text-[1.9rem] leading-[1.3] sm:text-5xl lg:text-[4.2rem] lg:leading-[1.15] font-black tracking-[-0.01em]">
              <span className="block">型番がわからなくても、</span>
              <span className="block">探して、届けます。</span>
            </h1>
            <p className="mt-8 text-base md:text-lg text-white/85 leading-loose max-w-xl">
              廃番品、型番不明、初めてのお取引。写真一枚からでも、
              該当品の特定、代替品のご提案、在庫確認まで一括で対応します。
            </p>
            <div className="mt-10 flex flex-col sm:flex-row gap-3">
              <Link
                href="/inquiry"
                className="btn-step inline-flex items-center justify-center gap-3 h-14 px-8 bg-kohaku text-white font-bold hover:bg-kohaku-dark"
              >
                アイテムを依頼する
                <Arrow />
              </Link>
              <Link
                href="/inventory"
                className="btn-step inline-flex items-center justify-center h-14 px-8 border border-white/60 text-white font-bold hover:bg-white hover:text-ai"
              >
                在庫を確認する
              </Link>
            </div>
          </div>

          <Link
            href="/exhibition"
            className="group enter mt-14 md:mt-20 self-start inline-flex items-center gap-4 border-l-2 border-kohaku pl-4 text-sm text-white/80 hover:text-white"
            style={{ animationDelay: "0.25s" }}
          >
            <span>
              <span className="block font-bold text-white">テクノメッセ</span>
              <span className="block mt-0.5">サトー産業は毎年出展しています。詳しく見る</span>
            </span>
            <Arrow className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      {/* ===== PROCESS ===== */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-5 photo-frame relative aspect-[4/5] overflow-hidden bg-steel">
            <Image
              src="/images/site/consult.webp"
              alt="カタログを見ながら相談するスタッフとお客様"
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="lg:col-span-7">
            <h2 className="text-3xl md:text-[2.6rem] leading-tight font-bold text-ink">
              必要なのは、
              <br className="sm:hidden" />
              アイテムの情報だけ。
            </h2>
            <p className="mt-5 text-muted leading-loose max-w-xl">
              調べる、比べる、手配する。その手間はすべて私たちが引き受けます。
            </p>
            <ol className="mt-10 border-t border-line">
              {steps.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[3.5rem_1fr] gap-4 py-6 border-b border-line">
                  <span className="font-num text-3xl font-semibold text-ai leading-none pt-1">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-ink">{s.title}</h3>
                    <p className="mt-1.5 text-sm text-muted leading-relaxed">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ===== CATEGORIES ===== */}
      <section className="bg-steel py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-6">
            <h2 className="text-3xl md:text-[2.6rem] leading-tight font-bold text-ink">
              工場で使うものなら、
              <br />
              ほぼすべて。
            </h2>
            <p className="mt-5 text-muted leading-loose max-w-lg">
              製造業から建設・プラントまで。「探しているけど見つからない」部品を、分野を問わずお探しします。
            </p>
            <ul className="mt-10 grid sm:grid-cols-2 gap-x-8 border-t border-line">
              {categories.map((c) => (
                <li key={c.label} className="border-b border-line">
                  <Link href="/inventory" className="group flex items-start justify-between gap-4 py-5">
                    <span>
                      <span className="block font-bold text-ink group-hover:text-ai">{c.label}</span>
                      <span className="block mt-1 text-xs text-muted">{c.items}</span>
                    </span>
                    <Arrow className="w-4 h-4 mt-1 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-kohaku" />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/inventory" className="link-draw inline-flex items-center gap-2 mt-8 font-bold text-ai">
              在庫商品をすべて見る
              <Arrow />
            </Link>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3 self-start">
            {[
              { src: "bearing-skf.webp", alt: "ベアリング" },
              { src: "generator.webp", alt: "発電機" },
              { src: "cobot.webp", alt: "協働ロボット" },
              { src: "booth-smc.webp", alt: "空圧機器メーカーの展示" },
            ].map((p, i) => (
              <div
                key={p.src}
                className={`photo-frame relative overflow-hidden bg-white aspect-square ${i % 2 === 1 ? "translate-y-8" : ""}`}
              >
                <Image
                  src={`/images/site/${p.src}`}
                  alt={p.alt}
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== STRENGTHS ===== */}
      <section className="grid lg:grid-cols-2">
        <div className="relative min-h-[320px] lg:min-h-full">
          <Image
            src="/images/site/building-dusk.webp"
            alt="夕暮れのサトー産業 社屋"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover object-[center_30%]"
          />
        </div>
        <div className="bg-ai text-white px-4 sm:px-10 lg:px-16 py-16 md:py-24">
          <h2 className="text-3xl md:text-[2.6rem] leading-tight font-bold">
            探すところから、
            <br />
            届けるところまで。
          </h2>
          <p className="mt-5 text-white/75 leading-loose max-w-lg">
            製品を売るだけではなく、調査から納品までを代行。ご担当者様の手間を減らします。
          </p>
          <ul className="mt-12 border-t border-white/15">
            {strengths.map((s) => (
              <li key={s.label} className="border-b border-white/15">
                <Link href={s.href} className="group flex items-center justify-between gap-6 py-6">
                  <span>
                    <span className="block text-xl font-bold">{s.label}</span>
                    <span className="block mt-1.5 text-sm text-white/75 leading-relaxed group-hover:text-white">{s.body}</span>
                  </span>
                  <Arrow className="w-5 h-5 shrink-0 text-white/60 transition-transform group-hover:translate-x-1 group-hover:text-white" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ===== EXHIBITION ===== */}
      <section className="relative py-20 md:py-28 overflow-hidden">
        <div className="kohaku-stripe absolute top-0 inset-x-0 h-3" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7">
              <p className="font-num text-sm font-semibold tracking-[0.2em] text-kohaku">TECHNO MESSE</p>
              <h2 className="mt-3 text-3xl md:text-[2.6rem] leading-tight font-bold text-ink">
                工場の困りごとを、
                <br className="hidden md:block" />
                会場で直接ご相談ください。
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-muted leading-loose">
                愛媛県内の産業技術・製品が集まる展示会「テクノメッセ」に、サトー産業は毎年出展しています。最新の機器を実際に手に取ってお試しいただけます。
              </p>
              <Link href="/exhibition" className="link-draw inline-flex items-center gap-2 mt-5 font-bold text-ai">
                展示会について
                <Arrow />
              </Link>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-2 md:grid-cols-4 md:grid-rows-2 gap-3 md:h-[560px]">
            <div className="photo-frame relative overflow-hidden col-span-2 row-span-2 aspect-[4/3] md:aspect-auto">
              <Image src="/images/site/booth-overhead.webp" alt="テクノメッセの会場" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            </div>
            <div className="photo-frame relative overflow-hidden aspect-square md:aspect-auto">
              <Image src="/images/site/demo-makita.webp" alt="電動工具の実演" fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" />
            </div>
            <div className="photo-frame relative overflow-hidden aspect-square md:aspect-auto">
              <Image src="/images/site/booth-koki.webp" alt="工具メーカーのブース" fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" />
            </div>
            <div className="photo-frame relative overflow-hidden col-span-2 aspect-[2/1] md:aspect-auto">
              <Image src="/images/site/conveyor.webp" alt="搬送機器の展示" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="bg-ai-deep text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-8">
            <h2 className="text-3xl md:text-5xl leading-tight font-black">まずは、型番ひとつから。</h2>
            <p className="mt-5 text-white/75 leading-loose max-w-xl">
              アイテム1点からのご依頼も承ります。情報が少なくても構いません。
              愛媛県内のお客様を迅速にサポートいたします。
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col gap-3">
            <Link
              href="/inquiry"
              className="btn-step inline-flex items-center justify-center gap-3 h-16 px-8 bg-kohaku text-white text-lg font-bold hover:bg-kohaku-dark"
            >
              アイテムを依頼する
              <Arrow />
            </Link>
            <p className="text-center text-sm text-white/60">平日 9:00〜17:00 受付</p>
          </div>
        </div>
      </section>
    </>
  );
}
