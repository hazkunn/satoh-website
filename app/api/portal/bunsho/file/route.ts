import { NextRequest, NextResponse } from "next/server";
import { operator, unauthorized } from "@/lib/portal/operator";
import { readDoc } from "@/lib/bunsho/store";
import { getPresignedDownloadUrlAs } from "@/lib/r2";

export const runtime = "nodejs";

// GET ?id=F-…[&view=1] → short-lived redirect to the R2 object (login required).
export async function GET(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  const f = (await readDoc()).files.find((x) => x.id === id);
  if (!f?.key) return NextResponse.json({ error: "ファイルが見つかりません" }, { status: 404 });
  return NextResponse.redirect(await getPresignedDownloadUrlAs(f.key, f.name, req.nextUrl.searchParams.has("view")));
}
