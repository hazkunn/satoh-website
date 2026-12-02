"use client";

import { useActionState, useState } from "react";
import { login } from "../actions";
import { accounts, DEMO_PICKS } from "@/lib/portal/accounts";
import { memberById } from "@/lib/portal/data";

export default function LoginForm({ next, demo }: { next?: string; demo: string | null }) {
  const [state, action, pending] = useActionState(login, undefined);
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);

  return (
    <div className="w-full max-w-sm">
      <div className="lg:hidden mb-8 flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-kohaku font-num text-lg font-bold text-white">S</span>
        <span className="font-num text-xl font-semibold tracking-[0.2em] text-ai">SATOH PORTAL</span>
      </div>
      <h2 className="text-2xl font-bold text-ink">ログイン</h2>
      <p className="mt-1 text-sm text-muted">社員IDとパスワードを入力してください</p>

      <form action={action} className="mt-8 space-y-5">
        <input type="hidden" name="next" value={next || ""} />
        <label className="block">
          <span className="text-xs font-bold tracking-wider text-muted">社員ID</span>
          <input
            name="id"
            value={id}
            onChange={(e) => setId(e.target.value)}
            autoComplete="username"
            required
            placeholder="例: kobayashi"
            className="mt-1.5 w-full rounded-lg border border-line bg-white px-4 py-3 text-ink outline-none transition focus:border-ai focus:ring-4 focus:ring-blue-100"
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold tracking-wider text-muted">パスワード</span>
          <div className="relative mt-1.5">
            <input
              name="password"
              type={show ? "text" : "password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoComplete="current-password"
              required
              className="w-full rounded-lg border border-line bg-white px-4 py-3 pr-16 text-ink outline-none transition focus:border-ai focus:ring-4 focus:ring-blue-100"
            />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-ink">
              {show ? "隠す" : "表示"}
            </button>
          </div>
        </label>
        {state?.error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-kohaku">{state.error}</p>}
        <button
          disabled={pending}
          className="w-full rounded-lg bg-ai py-3 font-bold text-white transition hover:bg-ai-deep disabled:opacity-60"
        >
          {pending ? "確認中…" : "ログイン"}
        </button>
      </form>

      {!demo && <p className="mt-6 text-xs text-muted">パスワードを忘れた場合・ロックされた場合は、管理者に仮パスワードの発行を依頼してください。</p>}
      {demo && <div className="mt-10 rounded-xl border border-dashed border-line bg-white p-4">
        <p className="text-xs font-bold text-muted">デモ用アカウント（パスワード未設定の社員は共通パスワード: {demo}）</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {DEMO_PICKS.map((k) => {
            const m = memberById(accounts[k]);
            return (
              <button
                key={k}
                type="button"
                onClick={() => { setId(k); setPw(demo); }}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition hover:border-ai ${id === k ? "border-ai bg-blue-50" : "border-line"}`}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ai text-xs font-bold text-white">{m.name[0]}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-ink">{m.name}</span>
                  <span className="block truncate text-[10px] text-muted">{m.role || m.dept}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>}
    </div>
  );
}
