"use client";

import { usePathname } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FloatingSocialIcon from "@/components/FloatingSocialIcon";
import AiWidget from "@/components/AiWidget/AiWidget";
import ShiireMode from "@/components/shiire/ShiireMode";

export default function ConditionalChrome({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Hide all chrome on stock-app routes
  if (pathname.startsWith("/stock-app") || pathname.startsWith("/portal")) {
    return <>{children}</>;
  }

  // 社員モード (仕入・受注 bar + carts) on every public page; shows only when signed in to the portal.
  return (
    <ShiireMode>
      <FloatingSocialIcon />
      <AiWidget />
      <Header />
      {children}
      <Footer />
    </ShiireMode>
  );
}