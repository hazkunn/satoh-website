import Link from "next/link";

const menu = [
  { href: "/", label: "ホーム" },
  { href: "/services", label: "サービス" },
  { href: "/inventory", label: "在庫商品" },
  { href: "/manufacturers", label: "取引メーカー" },
  { href: "/exhibition", label: "展示会" },
  { href: "/company", label: "会社概要" },
  { href: "/inquiry", label: "お問い合わせ" },
];

export default function Footer() {
  return (
    <footer className="bg-ai-deep text-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid place-items-center w-9 h-9 bg-white text-ai font-num text-xl font-bold leading-none"
              >
                S
              </span>
              <span className="flex flex-col leading-none">
                <span className="text-[19px] font-black tracking-[0.06em]">サトー産業</span>
                <span className="font-num text-[11px] font-semibold tracking-[0.18em] text-white/55 mt-1">
                  SATOH INDUSTRIES
                </span>
              </span>
            </div>
            <p className="text-white/70 text-sm leading-loose mt-6 max-w-sm">
              愛媛県四国中央市の産業資材・設備機器の商社です。
              型番がわからない部品、廃番品の代替品探しからご相談ください。
            </p>
          </div>

          <nav className="md:col-span-4" aria-label="フッターメニュー">
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3">
              {menu.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="link-draw text-sm text-white/75 hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-3 text-sm text-white/75 space-y-2">
            <p className="text-white font-bold mb-3">営業時間</p>
            <p>平日 9:00〜17:00</p>
            <p>土・日・祝日 休み</p>
            <p className="pt-3">愛媛県四国中央市三島宮川</p>
          </div>
        </div>

        <div className="border-t border-white/10 mt-14 pt-6 text-white/45 text-xs font-num tracking-wide">
          &copy; {new Date().getFullYear()} SATOH INDUSTRIES CO., LTD.
        </div>
      </div>
    </footer>
  );
}
