"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { logout } from "@/app/portal/actions";
import { files, members, posts, products, reports, statusStyle, type Member, type Status } from "@/lib/portal/data";
import { Avatar, Icon } from "./ui";
import { MeProvider } from "./me";

const NAV = [
  { href: "/portal", label: "ホーム", icon: "home", src: "" },
  { href: "/portal/board", label: "掲示板", icon: "megaphone", src: "NI Collabo" },
  { href: "/portal/schedule", label: "スケジュール", icon: "calendar", src: "NI Collabo" },
  { href: "/portal/kikou", label: "売上・仕入", icon: "box", src: "機工マスター" },
  { href: "/portal/denpyo/new", label: "売上・仕入入力", icon: "cart", src: "機工マスター" },
  { href: "/portal/mitsumori", label: "見積", icon: "doc", src: "機工マスター" },
  { href: "/portal/kessai", label: "請求・入金・支払", icon: "yen", src: "機工マスター" },
  { href: "/portal/torihiki", label: "取引先・単価", icon: "building", src: "機工マスター" },
  { href: "/portal/reports", label: "報告書・ファイル", icon: "folder", src: "VS Navi" },
] as const;

const STATUSES: Status[] = ["在社", "外出", "会議中", "出張", "テレワーク", "休暇"];

export default function PortalShell({ me, admin, notice, children }: { me: Member; admin?: boolean; notice?: "demo" | "temp" | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const [status, setStatus] = useState<Status>(me.status);
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-steel text-ink">
      {/* sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-ai-deep text-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <Link href="/portal" className="flex items-center gap-3 px-6 py-6">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-kohaku font-num text-lg font-bold">S</span>
          <span className="leading-tight">
            <span className="block font-num text-lg font-semibold tracking-[0.18em]">SATOH PORTAL</span>
            <span className="block text-[10px] tracking-[0.25em] text-blue-300">サトー産業 社内ポータル</span>
          </span>
        </Link>
        <nav className="mt-2 flex-1 space-y-1 px-3">
          {NAV.map((n) => {
            const active = n.href === "/portal" ? pathname === "/portal" : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${active ? "bg-white text-ai font-bold shadow" : "text-blue-100 hover:bg-white/10"}`}
              >
                <Icon name={n.icon} className="h-5 w-5 shrink-0" />
                <span className="flex-1 leading-tight">
                  <span className="block whitespace-nowrap">{n.label}</span>
                  {n.src && <span className={`block text-[10px] font-normal tracking-wide ${active ? "text-muted" : "text-blue-300/70"}`}>{n.src}</span>}
                </span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3 pb-0 space-y-0.5">
          <Link href="/portal/account" onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/10 ${pathname.startsWith("/portal/account") ? "bg-white/15 text-white" : "text-blue-100"}`}>
            <Icon name="lock" className="h-5 w-5" /> パスワード変更
          </Link>
          {admin && (
            <Link href="/portal/admin" onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/10 ${pathname.startsWith("/portal/admin") ? "bg-white/15 text-white" : "text-blue-100"}`}>
              <Icon name="settings" className="h-5 w-5" /> 管理
            </Link>
          )}
        </div>
        <form action={logout} className="p-3">
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-blue-100 hover:bg-white/10">
            <Icon name="logout" className="h-5 w-5" /> ログアウト
          </button>
        </form>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* main */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="lg:hidden rounded-lg p-2 hover:bg-steel" onClick={() => setOpen(true)} aria-label="メニュー">
            <Icon name="menu" className="h-5 w-5" />
          </button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-3">
            <label className="hidden sm:flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm">
              <span className={`h-2.5 w-2.5 rounded-full ${statusStyle[status]}`} />
              <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className="bg-transparent outline-none">
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <button className="relative rounded-full p-2 hover:bg-steel" aria-label="通知">
              <Icon name="bell" className="h-5 w-5 text-muted" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-kohaku" />
            </button>
            <div className="flex items-center gap-2">
              <Avatar member={me} size="h-9 w-9" />
              <div className="hidden md:block leading-tight">
                <p className="text-sm font-bold">{me.name}</p>
                <p className="text-[11px] text-muted">{me.dept}{me.role ? ` / ${me.role}` : ""}</p>
              </div>
            </div>
          </div>
        </header>
        {notice && !pathname.startsWith("/portal/account") && (
          <Link href="/portal/account" className="block border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 hover:bg-amber-100 sm:px-6">
            {notice === "demo"
              ? "デモ用の共通パスワードでログイン中です。ここをクリックして、ご自身のパスワードを設定してください。"
              : "仮パスワードでログイン中です。ここをクリックして、パスワードを変更してください。"}
          </Link>
        )}
        <main className="p-4 sm:p-6 lg:p-8"><MeProvider me={me}>{children}</MeProvider></main>
      </div>
    </div>
  );
}

type Hit = { group: string; label: string; sub: string; href: string };

function GlobalSearch() {
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const has = (...t: string[]) => t.some((x) => x.toLowerCase().includes(s));
    const out: Hit[] = [];
    products.filter((p) => has(p.code, p.name, p.maker, ...p.sales.map((x) => x.customer), ...p.purchases.map((x) => x.supplier)))
      .slice(0, 4).forEach((p) => out.push({ group: "商品（機工マスター）", label: `${p.code}  ${p.name}`, sub: `${p.maker} · 在庫 ${p.stock}${p.unit}`, href: `/portal/kikou?code=${encodeURIComponent(p.code)}` }));
    members.filter((m) => has(m.name, m.kana, m.dept)).slice(0, 3)
      .forEach((m) => out.push({ group: "社員", label: m.name, sub: `${m.dept} · ${m.status}`, href: `/portal/schedule?m=${m.id}` }));
    posts.filter((p) => has(p.title, p.body)).slice(0, 3)
      .forEach((p) => out.push({ group: "掲示板", label: p.title, sub: p.date, href: "/portal/board" }));
    const folderOf = (f: string, name: string) => (name.includes("カタログ") ? "メーカーカタログ" : f);
    [...reports.map((r) => ({ t: r.title, b: r.body, d: r.date, p: `日報/${r.author}` })), ...files.map((f) => ({ t: f.name, b: f.folder, d: f.date, p: folderOf(f.folder, f.name) }))]
      .filter((r) => has(r.t, r.b)).slice(0, 3)
      .forEach((r) => out.push({ group: "報告書・ファイル", label: r.t, sub: r.d, href: `/portal/reports?path=${encodeURIComponent(r.p)}` }));
    return out;
  }, [q]);

  return (
    <div className="relative w-full max-w-xl">
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        ref={ref}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setFocus(true)}
        onBlur={() => setTimeout(() => setFocus(false), 150)}
        placeholder="品番・得意先・社員・ファイルを横断検索"
        className="w-full rounded-full border border-line bg-steel py-2 pl-9 pr-14 text-sm outline-none transition focus:border-ai focus:bg-white focus:ring-4 focus:ring-blue-100"
      />
      <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-line bg-white px-1.5 text-[10px] text-muted">Ctrl K</kbd>
      {focus && q && (
        <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-xl border border-line bg-white shadow-2xl">
          {hits.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">「{q}」に一致する結果はありません</p>}
          {hits.map((h, i) => (
            <div key={i}>
              {(i === 0 || hits[i - 1].group !== h.group) && (
                <p className="bg-steel px-4 py-1.5 text-[11px] font-bold tracking-wider text-muted">{h.group}</p>
              )}
              <button
                onMouseDown={() => { router.push(h.href); setQ(""); }}
                className="flex w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left hover:bg-blue-50"
              >
                <span className="truncate text-sm font-medium">{h.label}</span>
                <span className="shrink-0 text-xs text-muted">{h.sub}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
