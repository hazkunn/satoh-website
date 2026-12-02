import { NextRequest, NextResponse } from "next/server";
import { body, handle, operator, unauthorized } from "@/lib/portal/operator";
import { deleteTorihiki, listTorihiki, saveTorihiki } from "@/lib/master/store";
import type { Torihiki } from "@/lib/master/types";

export async function GET() {
  if (!(await operator())) return unauthorized();
  return handle("torihiki", async () => ({ items: await listTorihiki() }));
}

export async function POST(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const b = await body<Partial<Torihiki>>(req);
  if (!b) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  return handle("torihiki", async () => ({ item: await saveTorihiki(b) }));
}

export async function DELETE(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const code = req.nextUrl.searchParams.get("code") || "";
  return handle("torihiki", async () => { await deleteTorihiki(code); return { ok: true }; });
}
