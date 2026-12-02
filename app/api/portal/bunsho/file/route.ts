import { NextRequest, NextResponse } from "next/server";
import { operator, unauthorized } from "@/lib/portal/operator";
import { readDoc } from "@/lib/bunsho/store";
import { getPresignedDownloadUrlAs } from "@/lib/r2";

export const runtime = "nodejs";

// Types a browser can show by itself. Anything else is served as a download even with ?view
// (never text/html etc., so an uploaded page can't run script on our domain's link).
const VIEWABLE: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", bmp: "image/bmp", txt: "text/plain; charset=utf-8", csv: "text/plain; charset=utf-8",
  mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav",
};
const viewType = (name: string) => VIEWABLE[name.split(".").pop()?.toLowerCase() || ""] || "application/octet-stream";

// GET ?id=F-…[&view=1] → short-lived redirect to the R2 object (login required).
export async function GET(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  const f = (await readDoc()).files.find((x) => x.id === id);
  if (!f?.key) return NextResponse.json({ error: "ファイルが見つかりません" }, { status: 404 });
  const view = req.nextUrl.searchParams.has("view");
  return NextResponse.redirect(await getPresignedDownloadUrlAs(f.key, f.name, view, 600, view ? viewType(f.name) : undefined));
}
