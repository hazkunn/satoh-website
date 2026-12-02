import { redirect } from "next/navigation";
import { getSession } from "@/lib/portal/session";
import { memberById } from "@/lib/portal/data";
import { loginIdOf, PW_MIN, readAuth } from "@/lib/portal/auth";
import PasswordForm from "./PasswordForm";

export const metadata = { title: "パスワード変更 | SATOH PORTAL" };
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ first?: string }> }) {
  const s = await getSession();
  if (!s) redirect("/portal/login");
  const me = memberById(s.memberId);
  const u = (await readAuth(true)).users[s.memberId];
  const { first } = await searchParams;
  const needCurrent = !!u && !u.temp;
  const state = !u ? "未設定（デモ用パスワードでログイン中）" : u.temp ? "仮パスワード（変更してください）" : `設定済み（${u.at.slice(0, 10)} 更新）`;

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">パスワード変更</h1>
      {(first || u?.temp) && (
        <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          仮パスワードでログインしました。ご自身だけが知っているパスワードに変更してください。
        </p>
      )}
      {!u && (
        <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          まだ個人パスワードがありません。デモ用パスワードは全員共通なので、ここでご自身のパスワードを設定してください。設定後はデモ用パスワードではログインできなくなります。
        </p>
      )}
      <div className="mt-6 rounded-xl border border-line bg-white p-6">
        <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
          <dt className="text-muted">氏名</dt><dd className="font-bold">{me?.name}</dd>
          <dt className="text-muted">ログインID</dt><dd className="font-num">{loginIdOf(s.memberId)}</dd>
          <dt className="text-muted">パスワード</dt><dd>{state}</dd>
        </dl>
        <PasswordForm needCurrent={needCurrent} min={PW_MIN} />
      </div>
    </div>
  );
}
