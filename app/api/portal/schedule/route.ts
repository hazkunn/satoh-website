import { NextRequest, NextResponse } from "next/server";
import { body, handle, operator, unauthorized } from "@/lib/portal/operator";
import { isAdmin } from "@/lib/portal/auth";
import { addEvent, deleteEvent, listSchedule, type SavedEvent } from "@/lib/portal/schedule";

export async function GET() {
  const me = await operator();
  if (!me) return unauthorized();
  return handle("schedule", async () => ({ ...(await listSchedule()), admin: isAdmin(me.id) }));
}

export async function POST(req: NextRequest) {
  const me = await operator();
  if (!me) return unauthorized();
  const b = await body<Partial<SavedEvent>>(req);
  if (!b) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  return handle("schedule", async () => ({ event: await addEvent(me, b) }));
}

export async function DELETE(req: NextRequest) {
  const me = await operator();
  if (!me) return unauthorized();
  const id = req.nextUrl.searchParams.get("id") || "";
  return handle("schedule", async () => { await deleteEvent(me, id); return { ok: true }; });
}
