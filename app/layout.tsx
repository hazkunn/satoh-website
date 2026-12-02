import type { Metadata } from "next";
import { Barlow_Condensed, Geist_Mono, Zen_Kaku_Gothic_New } from "next/font/google";
import "./globals.css";
import ConditionalChrome from "@/components/ConditionalChrome";
import ScrollProgress from "@/components/ScrollProgress";

// Japanese glyphs are served by Google in unicode-range slices, so the font
// is not preloaded (there is no Japanese subset to preload).
const zen = Zen_Kaku_Gothic_New({
  variable: "--font-zen",
  weight: ["400", "500", "700", "900"],
  subsets: ["latin"],
  preload: false,
  display: "swap",
});

const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "サトー産業 | 愛媛県四国中央市の産業資材・設備機器 総合商社",
  description:
    "愛媛県四国中央市のサトー産業は、産業資材・設備機器の総合商社です。型番不明・廃番品もお任せください。最適な製品マッチング、代替品提案、在庫確認までワンストップで対応。愛媛県内のお客様を迅速にサポートいたします。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${zen.variable} ${barlow.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ScrollProgress />
        <ConditionalChrome>
          {/* overflow-x-clip is a content-level guard: it hard-clips any
              horizontal overhang (animated reveals, bleeding decorations) so it
              can never widen the document and push the fixed AI/social edge tabs
              off-screen on phones. `clip` rather than `hidden` so overflow-y
              stays visible and no nested scroll container is created. */}
          <main className="flex-1 overflow-x-clip">{children}</main>
        </ConditionalChrome>
      </body>
    </html>
  );
}