import { NextRequest, NextResponse } from "next/server";
import { body, handle, operator, unauthorized } from "@/lib/portal/operator";
import { cancelPayment, listPayments, savePayment } from "@/lib/kessai/store";
import type { Payment } from "@/lib/kessai/types";

// 入金・支払. GET → {records} · POST {kind, partyCode, party, date, amount, fee?, method, note?} · DELETE ?id= (取消)

export async function GET() {
  if (!(await operator())) return unauthorized();
  return handle("kessai", async () => ({ records: await listPayments() }));
}

export async function POST(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const b = await body<Partial<Payment>>(req);
  if (!b) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  return handle("kessai", async () => ({ item: await savePayment(b, op) }));
}

export async function DELETE(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  return handle("kessai", async () => ({ item: await cancelPayment(id, op) }));
}
