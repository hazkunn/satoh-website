import { NextRequest, NextResponse } from "next/server";
import { body, handle, operator, unauthorized } from "@/lib/portal/operator";
import { deleteMitsumori, getMitsumori, listMitsumori, MasterError, saveMitsumori } from "@/lib/master/store";
import type { Mitsumori } from "@/lib/master/types";

export async function GET(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const id = req.nextUrl.searchParams.get("id");
  return handle("mitsumori", async () => {
    if (!id) return { items: await listMitsumori() };
    const item = await getMitsumori(id);
    if (!item) throw new MasterError("見積が見つかりません");
    return { item };
  });
}

export async function POST(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const b = await body<Partial<Mitsumori>>(req);
  if (!b) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  return handle("mitsumori", async () => ({ item: await saveMitsumori(b, op) }));
}

export async function DELETE(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  return handle("mitsumori", async () => { await deleteMitsumori(id); return { ok: true }; });
}
