import LoginForm from "./LoginForm";
import { DEMO_PASSWORD, readAuth } from "@/lib/portal/auth";

export const metadata = { title: "ログイン | SATOH PORTAL", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // The shared demo password is only sent to the browser while demo mode is on.
  const demo = await readAuth().then((d) => (d.demoMode ? DEMO_PASSWORD : null)).catch(() => null);
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-white">
      {/* brand side */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-ai-deep text-white p-12">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "44px 44px" }}
        />
        <div aria-hidden className="absolute -right-40 -bottom-40 h-[520px] w-[520px] rounded-full bg-blue-500/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-kohaku font-num text-xl font-bold">S</span>
          <span className="font-num text-2xl font-semibold tracking-[0.2em]">SATOH PORTAL</span>
        </div>
        <div className="relative">
          <p className="text-sm tracking-[0.3em] text-blue-200">サトー産業 社内ポータル</p>
          <h1 className="mt-4 text-5xl font-black leading-tight">
            社内のすべてを、
            <br />
            ひとつの画面に。
          </h1>
          <p className="mt-6 max-w-md text-blue-100/80 leading-relaxed">
            在庫・仕入・販売、掲示板とスケジュール、報告書とファイル。これまで別々だった3つのシステムを、ひとつのログインでまとめて使えます。
          </p>
        </div>
        <p className="relative text-xs text-blue-200/60">© SATOH INDUSTRIES CO., LTD. 愛媛県四国中央市</p>
      </div>
      {/* form side */}
      <div className="flex items-center justify-center px-6 py-16 bg-steel lg:bg-white">
        <LoginForm next={next} demo={demo} />
      </div>
    </div>
  );
}
