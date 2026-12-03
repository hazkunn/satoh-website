import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { body, handle, operator, unauthorized } from "@/lib/portal/operator";
import { MasterError } from "@/lib/master/store";
import { cancelSlip, getSlip, saveShiireSlip, saveUriage } from "@/lib/shiire/denpyo";
import { cancelArrival, nyukaShiire } from "@/lib/shiire/nyuka";
import type { NyukaInput, ShiireInput, UriageInput } from "@/lib/shiire/types";

// 売上入力 / 仕入入力 slips. GET ?id=SO-…|PO-… · POST {kind:"uriage"|"shiire", …} · DELETE ?id= (伝票取消)
// PATCH ?id=PO-… {action:"nyuka", date, slipNo, lines:[{i,qty}]} (在庫注文 → 仕入登録) | {action:"nyukaCancel", no}

export async function GET(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  return handle("denpyo", async () => {
    const item = await getSlip(id);
    if (!item) throw new MasterError("伝票が見つかりません");
    return { item };
  });
}

export async function POST(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const b = await body<(UriageInput & { kind: "uriage" }) | (ShiireInput & { kind: "shiire" })>(req);
  if (!b || (b.kind !== "uriage" && b.kind !== "shiire")) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  return handle("denpyo", async () => {
    const r = b.kind === "uriage" ? await saveUriage(b, op) : await saveShiireSlip(b, op);
    revalidateTag("inventory", { expire: 0 });
    return r;
  });
}

export async function DELETE(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  return handle("denpyo", async () => {
    const r = await cancelSlip(id, op);
    revalidateTag("inventory", { expire: 0 });
    return r;
  });
}

export async function PATCH(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  const b = await body<(NyukaInput & { action: "nyuka" }) | { action: "nyukaCancel"; no: number }>(req);
  if (!b || (b.action !== "nyuka" && b.action !== "nyukaCancel")) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  return handle("denpyo", async () => {
    const r = b.action === "nyuka" ? await nyukaShiire(id, b, op) : await cancelArrival(id, Number(b.no), op);
    revalidateTag("inventory", { expire: 0 });
    return r;
  });
}
