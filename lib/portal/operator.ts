import "server-only";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/portal/session";
import { memberById } from "@/lib/portal/data";
import { MasterError } from "@/lib/master/store";

/** The logged-in portal member, or null. */
export async function operator() {
  const s = await getSession();
  const m = s ? memberById(s.memberId) : undefined;
  return m ? { id: m.id, name: m.name } : null;
}

export const unauthorized = () => NextResponse.json({ error: "ログインが必要です" }, { status: 401 });

/** Run a handler; MasterError → 400 with its message, anything else → 500. */
export async function handle(tag: string, fn: () => Promise<unknown>) {
  try {
    return NextResponse.json(await fn(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof MasterError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(`[api/portal/${tag}]`, e);
    return NextResponse.json({ error: "処理に失敗しました（データに接続できません）" }, { status: 500 });
  }
}

export async function body<T>(req: Request): Promise<T | null> {
  try { return (await req.json()) as T; } catch { return null; }
}
