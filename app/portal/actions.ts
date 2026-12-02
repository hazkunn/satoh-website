"use server";

import { redirect } from "next/navigation";
import { accounts } from "@/lib/portal/accounts";
import { createSession, deleteSession } from "@/lib/portal/session";

export type LoginState = { error?: string } | undefined;

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const id = String(form.get("id") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");
  const next = String(form.get("next") || "");
  const memberId = accounts[id];
  const expected = process.env.PORTAL_DEMO_PASSWORD || "satoh2026";
  if (!memberId || password !== expected) {
    return { error: "ログインIDまたはパスワードが正しくありません" };
  }
  await createSession(memberId);
  redirect((next.startsWith("/portal") && !next.startsWith("/portal/login")) || next.startsWith("/stock-app") ? next : "/portal");
}

export async function logout() {
  await deleteSession();
  redirect("/portal/login");
}
