import { NextRequest, NextResponse } from "next/server";
import { body, handle, operator, unauthorized } from "@/lib/portal/operator";
import { deleteTanka, listTanka, saveTanka } from "@/lib/master/store";
import type { Tanka } from "@/lib/master/types";

export async function GET(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const customer = req.nextUrl.searchParams.get("customer") || undefined;
  return handle("tanka", async () => ({ items: await listTanka(customer) }));
}

export async function POST(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const b = await body<Partial<Tanka>>(req);
  if (!b) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  return handle("tanka", async () => ({ item: await saveTanka(b, op.name) }));
}

export async function DELETE(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  return handle("tanka", async () => { await deleteTanka(id); return { ok: true }; });
}
