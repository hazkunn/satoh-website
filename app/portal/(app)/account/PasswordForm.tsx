"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { changeMyPassword } from "@/app/portal/actions";

const input = "mt-1.5 w-full rounded-lg border border-line bg-white px-4 py-2.5 text-ink outline-none transition focus:border-ai focus:ring-4 focus:ring-blue-100";

export default function PasswordForm({ needCurrent, min }: { needCurrent: boolean; min: number }) {
  const [state, action, pending] = useActionState(changeMyPassword, undefined);
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";

  if (state?.ok) {
    return (
      <div className="mt-6 rounded-lg bg-emerald-50 px-4 py-4 text-sm text-emerald-900">
        パスワードを変更しました。次回から新しいパスワードでログインしてください。
        <Link href="/portal" className="ml-2 font-bold text-ai underline">ホームへ</Link>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-4">
      {needCurrent && (
        <label className="block">
          <span className="text-xs font-bold text-muted">現在のパスワード</span>
          <input name="current" type={type} required autoComplete="current-password" className={input} />
        </label>
      )}
      <label className="block">
        <span className="text-xs font-bold text-muted">新しいパスワード（{min}文字以上・英字と数字を含む）</span>
        <input name="password" type={type} required minLength={min} autoComplete="new-password" className={input} />
      </label>
      <label className="block">
        <span className="text-xs font-bold text-muted">新しいパスワード（確認）</span>
        <input name="confirm" type={type} required minLength={min} autoComplete="new-password" className={input} />
      </label>
      <label className="flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> パスワードを表示
      </label>
      {state?.error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-kohaku">{state.error}</p>}
      <button disabled={pending} className="rounded-lg bg-ai px-6 py-2.5 font-bold text-white hover:bg-ai-deep disabled:opacity-60">
        {pending ? "変更中…" : "変更する"}
      </button>
    </form>
  );
}
