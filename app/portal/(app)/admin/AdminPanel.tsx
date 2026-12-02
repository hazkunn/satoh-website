"use client";

import { useActionState } from "react";
import Link from "next/link";
import { adminAction } from "@/app/portal/actions";

export type Row = {
  id: string; name: string; dept: string; loginId: string;
  pw: "none" | "temp" | "set"; at: string; locked: boolean; fails: number; self: boolean;
};

const PW_LABEL = {
  none: { t: "未設定", c: "bg-gray-100 text-gray-600" },
  temp: { t: "仮パスワード", c: "bg-amber-100 text-amber-900" },
  set: { t: "設定済み", c: "bg-emerald-100 text-emerald-800" },
};

export default function AdminPanel({ rows, demoMode, meHasPw }: { rows: Row[]; demoMode: boolean; meHasPw: boolean }) {
  const [state, action, pending] = useActionState(adminAction, undefined);
  const noPw = rows.filter((r) => r.pw !== "set").length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">管理（ログイン・パスワード）</h1>

      {state?.error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-kohaku">{state.error}</p>}
      {state?.msg && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{state.msg}</p>}
      {state?.temp && (
        <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-5">
          <p className="text-sm font-bold text-amber-900">仮パスワード（この画面を閉じると二度と表示されません。本人に直接伝えてください）</p>
          <p className="mt-3 text-sm">{state.temp.name}　ログインID: <span className="font-num font-bold">{state.temp.loginId}</span></p>
          <p className="mt-1 select-all font-num text-2xl font-bold tracking-widest">{state.temp.pw}</p>
          <p className="mt-2 text-xs text-amber-900">本人が初回ログインすると、パスワード変更画面が開きます。</p>
        </div>
      )}

      <section className="rounded-xl border border-line bg-white p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">デモモード
              <span className={`rounded-full px-2.5 py-0.5 text-xs ${demoMode ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"}`}>{demoMode ? "オン" : "オフ"}</span>
            </h2>
            <p className="mt-1 text-sm text-muted">
              {demoMode
                ? "オン：個人パスワード未設定の社員は、共通のデモ用パスワードでログインできます。ログイン画面にデモ用アカウントが表示されます。"
                : "オフ：個人パスワードを持つ社員だけがログインできます。実運用はこちら。"}
            </p>
            {demoMode && noPw > 0 && (
              <p className="mt-1 text-sm text-muted">オフにすると、パスワード未設定・仮パスワードの {noPw} 名は、仮パスワードを発行するまでログインできません。</p>
            )}
            {demoMode && !meHasPw && (
              <p className="mt-1 text-sm text-kohaku">オフにする前に、<Link href="/portal/account" className="underline">ご自身のパスワードを設定</Link>してください。</p>
            )}
          </div>
          <form action={action}>
            <input type="hidden" name="op" value={demoMode ? "demo-off" : "demo-on"} />
            <button
              disabled={pending || (demoMode && !meHasPw)}
              onClick={(e) => { if (!confirm(demoMode ? "デモモードをオフにします。よろしいですか？" : "デモモードをオンにします。共通パスワードでログインできるようになります。よろしいですか？")) e.preventDefault(); }}
              className={`rounded-lg px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${demoMode ? "bg-ai hover:bg-ai-deep" : "bg-kohaku hover:opacity-90"}`}
            >
              {demoMode ? "オフにする（実運用）" : "オンにする"}
            </button>
          </form>
        </div>
      </section>

      <section className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-steel text-left text-xs text-muted">
            <tr><th className="px-4 py-3">社員</th><th className="px-4 py-3">ログインID</th><th className="px-4 py-3">パスワード</th><th className="px-4 py-3">状態</th><th className="px-4 py-3"></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3"><span className="font-bold">{r.name}</span><span className="ml-2 text-xs text-muted">{r.dept}</span></td>
                <td className="px-4 py-3 font-num">{r.loginId}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${PW_LABEL[r.pw].c}`}>{PW_LABEL[r.pw].t}</span>
                  {r.at && <span className="ml-2 text-xs text-muted">{r.at}</span>}
                </td>
                <td className="px-4 py-3 text-xs">
                  {r.locked ? <span className="font-bold text-kohaku">ロック中</span> : r.fails ? <span className="text-muted">失敗 {r.fails} 回</span> : <span className="text-muted">—</span>}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {(r.locked || r.fails > 0) && (
                    <form action={action} className="inline">
                      <input type="hidden" name="op" value="unlock" /><input type="hidden" name="member" value={r.id} />
                      <button disabled={pending} className="mr-2 rounded-lg border border-line px-3 py-1.5 text-xs hover:border-ai">ロック解除</button>
                    </form>
                  )}
                  {r.self ? (
                    <Link href="/portal/account" className="rounded-lg border border-line px-3 py-1.5 text-xs hover:border-ai">パスワード変更</Link>
                  ) : (
                    <form action={action} className="inline">
                      <input type="hidden" name="op" value="temp" /><input type="hidden" name="member" value={r.id} />
                      <button
                        disabled={pending}
                        onClick={(e) => { if (!confirm(`${r.name} さんの仮パスワードを発行します。今のパスワードは使えなくなります。よろしいですか？`)) e.preventDefault(); }}
                        className="rounded-lg border border-line px-3 py-1.5 text-xs hover:border-ai"
                      >
                        仮パスワード発行
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-muted">パスワードはR2に暗号学的ハッシュ（scrypt）で保存され、管理者にも見えません。5回続けて間違えると15分ロックされます。</p>
    </div>
  );
}
