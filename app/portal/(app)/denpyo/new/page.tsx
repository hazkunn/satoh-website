"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import DenpyoEditor from "@/components/master/DenpyoEditor";

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}

function Inner() {
  const p = useSearchParams();
  const copy = p.get("copy") || "";
  const kind = p.get("kind") === "shiire" || copy.startsWith("PO-") ? "shiire" : "uriage";
  return <DenpyoEditor key={kind} kind={kind} />;
}
