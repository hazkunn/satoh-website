"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";

const navItems = [
  { href: "/services", label: "サービス" },
  { href: "/inventory", label: "在庫商品" },
  { href: "/manufacturers", label: "取引メーカー" },
  { href: "/exhibition", label: "展示会" },
  { href: "/company", label: "会社概要" },
];

export default function Header() {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock body scroll while the mobile menu is open.
  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMenuOpen]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      <header
        className={`bg-white sticky top-0 z-50 border-b transition-shadow duration-300 ${
          scrolled
            ? "border-line shadow-[0_8px_24px_-16px_rgba(17,27,48,0.35)]"
            : "border-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16 md:h-[72px]">
            {/* Wordmark */}
            <Link
              href="/"
              className="flex items-center gap-3 shrink-0"
              onClick={() => setIsMenuOpen(false)}
            >
              <span
                aria-hidden="true"
                className="grid place-items-center w-9 h-9 bg-ai text-white font-num text-xl font-bold leading-none"
              >
                S
              </span>
              <span className="flex flex-col leading-none">
                <span className="text-[19px] font-black tracking-[0.06em] text-ink">
                  サトー産業
                </span>
                <span className="font-num text-[11px] font-semibold tracking-[0.18em] text-muted mt-1">
                  SATOH INDUSTRIES
                </span>
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-8 ml-auto mr-8">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`relative py-2 text-[15px] font-medium transition-colors after:absolute after:left-0 after:bottom-0 after:h-[2px] after:bg-kohaku after:transition-all after:duration-300 ${
                    isActive(item.href)
                      ? "text-ink after:w-full"
                      : "text-muted hover:text-ink after:w-0 hover:after:w-full"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <Link
              href="/inquiry"
              className="btn-step hidden lg:inline-flex items-center h-11 px-6 bg-kohaku text-white text-[15px] font-bold hover:bg-kohaku-dark"
            >
              アイテムを依頼する
            </Link>

            {/* Mobile Menu Button */}
            <button
              className="lg:hidden ml-auto p-2 -mr-2 text-ink"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label="メニューを開く"
              aria-expanded={isMenuOpen}
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation. Rendered as a sibling of <header> so the fixed
          overlay always covers the viewport. */}
      <div
        className={`lg:hidden fixed inset-0 z-[60] bg-white flex flex-col transition-opacity duration-300 ${
          isMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!isMenuOpen}
      >
        <div className="flex items-center h-16 px-4 sm:px-6 border-b border-line">
          <span className="text-[19px] font-black tracking-[0.06em] text-ink">サトー産業</span>
          <button
            className="ml-auto p-2 -mr-2 text-ink"
            onClick={() => setIsMenuOpen(false)}
            aria-label="メニューを閉じる"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <nav className="px-4 sm:px-6 pt-2 flex-1">
          {[{ href: "/", label: "ホーム" }, ...navItems].map((item, i) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between py-4 border-b border-line text-lg font-bold text-ink"
              style={{
                transform: isMenuOpen ? "none" : "translateY(10px)",
                opacity: isMenuOpen ? 1 : 0,
                transition: "transform 0.4s ease, opacity 0.4s ease",
                transitionDelay: isMenuOpen ? `${80 + i * 40}ms` : "0ms",
              }}
              onClick={() => setIsMenuOpen(false)}
            >
              {item.label}
              <svg className="w-4 h-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />
              </svg>
            </Link>
          ))}
        </nav>
        <div className="p-4 sm:p-6">
          <Link
            href="/inquiry"
            onClick={() => setIsMenuOpen(false)}
            className="flex items-center justify-center h-14 bg-kohaku text-white font-bold text-base"
          >
            アイテムを依頼する
          </Link>
        </div>
      </div>
    </>
  );
}
