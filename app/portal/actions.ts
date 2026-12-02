"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSession, deleteSession, getSession } from "@/lib/portal/session";
import { memberById } from "@/lib/portal/data";
import { txMessage } from "@/lib/r2Tx";
import { changePassword, checkLogin, checkNewPw, isAdmin, issueTemp, loginIdOf, setDemoMode, unlock } from "@/lib/portal/auth";

export type LoginState = { error?: string } | undefined;

const safeNext = (next: string) =>
  (next.startsWith("/portal") && !next.startsWith("/portal/login")) || next.startsWith("/stock-app") ? next : "/portal";

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const id = String(form.get("id") || "").trim().toLowerCase().slice(0, 40);
  const password = String(form.get("password") || "").slice(0, 200);
  const next = String(form.get("next") || "");
  let r;
  try {
    r = await checkLogin(id, password);
  } catch (e) {
    if (txMessage(e)) return { error: txMessage(e)! };
    console.error("[portal/login]", e);
    return { error: "ログイン処理に失敗しました（データに接続できません）。しばらくしてから再度お試しください。" };
  }
  if (!r.ok) return { error: r.error };
  await createSession(r.memberId, { demo: r.demo, pv: r.pv });
  redirect(r.temp ? "/portal/account?first=1" : safeNext(next));
}

export async function logout() {
  await deleteSession();
  redirect("/portal/login");
}

export type PwState = { error?: string; ok?: boolean } | undefined;

export async function changeMyPassword(_prev: PwState, form: FormData): Promise<PwState> {
  const s = await getSession();
  if (!s) redirect("/portal/login");
  const current = String(form.get("current") || "");
  const pw = String(form.get("password") || "");
  const err = checkNewPw(pw, String(form.get("confirm") || ""));
  if (err) return { error: err };
  try {
    const r = await changePassword(s.memberId, current, pw);
    if ("error" in r) return { error: r.error };
    await createSession(s.memberId, { pv: r.pv });
  } catch (e) {
    if (txMessage(e)) return { error: txMessage(e)! };
    console.error("[portal/password]", e);
    return { error: "変更に失敗しました（データに接続できません）" };
  }
  // no revalidatePath here: re-rendering the layout in this request would still see the old cookie
  return { ok: true };
}

export type AdminState = { error?: string; msg?: string; temp?: { name: string; loginId: string; pw: string } } | undefined;

export async function adminAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const s = await getSession();
  if (!s) redirect("/portal/login");
  if (!isAdmin(s.memberId)) return { error: "管理者のみ操作できます" };
  const op = String(form.get("op") || "");
  const target = String(form.get("member") || "");
  try {
    if (op === "demo-on" || op === "demo-off") {
      const err = await setDemoMode(op === "demo-on", s.memberId);
      if (err) return { error: err };
      revalidatePath("/portal/admin");
      return { msg: op === "demo-on" ? "デモモードをオンにしました" : "デモモードをオフにしました。デモ用パスワードでは誰もログインできません。" };
    }
    const m = memberById(target);
    if (!m || !loginIdOf(target)) return { error: "社員が見つかりません" };
    if (op === "temp") {
      if (target === s.memberId) return { error: "ご自身のパスワードは「パスワード変更」から変更してください" };
      const pw = await issueTemp(target);
      revalidatePath("/portal/admin");
      return { msg: `${m.name} さんの仮パスワードを発行しました`, temp: { name: m.name, loginId: loginIdOf(target), pw } };
    }
    if (op === "unlock") {
      await unlock(target);
      revalidatePath("/portal/admin");
      return { msg: `${m.name} さんのロックを解除しました` };
    }
  } catch (e) {
    if (txMessage(e)) return { error: txMessage(e)! };
    console.error("[portal/admin]", e);
    return { error: "処理に失敗しました（データに接続できません）" };
  }
  return { error: "操作が不正です" };
}
