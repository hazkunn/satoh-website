import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "お問い合わせ | サトー産業",
  description:
    "サトー産業へのアイテムのご依頼・お問い合わせ。製品名、型番、写真など、わかる範囲でお知らせください。お電話 0896-23-2031（平日 9:00〜17:00）。",
};

export default function InquiryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
