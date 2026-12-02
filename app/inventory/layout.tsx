import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "在庫商品 | サトー産業",
  description:
    "サトー産業の在庫商品。商品名・カテゴリ・メーカー・型番で検索できます。掲載のない商品も、お気軽にお問い合わせください。",
};

export default function InventoryLayout({ children }: { children: React.ReactNode }) {
  return children; // the 社員モード bar now wraps every public page (components/ConditionalChrome.tsx)
}
