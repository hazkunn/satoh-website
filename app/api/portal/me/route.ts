import { NextResponse } from "next/server";
import { getSession } from "@/lib/portal/session";
import { memberById } from "@/lib/portal/data";

// Lets public pages (homepage inventory) know whether an employee is signed in,
// without making those pages dynamic.
export async function GET() {
  const s = await getSession();
  const m = s ? memberById(s.memberId) : undefined;
  if (!m) return NextResponse.json({ me: null }, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(
    { me: { id: m.id, name: m.name, dept: m.dept } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
