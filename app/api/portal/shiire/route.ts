import { txMessage } from "@/lib/r2Tx";
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getSession } from "@/lib/portal/session";
import { memberById } from "@/lib/portal/data";
import { ShiireError, listShiire, receiveShiire } from "@/lib/shiire/store";
import type { ShiireRequest } from "@/lib/shiire/types";
import { MasterError } from "@/lib/master/store";

async function operator() {
  const s = await getSession();
  const m = s ? memberById(s.memberId) : undefined;
  return m ? { id: m.id, name: m.name } : null;
}

export async function GET() {
  if (!(await operator())) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  try {
    return NextResponse.json({ records: await listShiire() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/portal/shiire] read failed:", e);
    return NextResponse.json({ error: "在庫注文・仕入履歴の読み込みに失敗しました" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const op = await operator();
  if (!op) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  let body: ShiireRequest;
  try {
    body = (await request.json()) as ShiireRequest;
  } catch {
    return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  }
  try {
    const record = await receiveShiire(body, op);
    revalidateTag("inventory", { expire: 0 }); // expire now, so the refresh right after shows the new stock
    return NextResponse.json({ record });
  } catch (e) {
    if (e instanceof ShiireError || e instanceof MasterError) return NextResponse.json({ error: e.message }, { status: 400 });
    if (txMessage(e)) return NextResponse.json({ error: txMessage(e) }, { status: 503 });
    console.error("[api/portal/shiire] write failed:", e);
    return NextResponse.json({ error: "在庫注文の登録に失敗しました（在庫データに接続できません）" }, { status: 500 });
  }
}
