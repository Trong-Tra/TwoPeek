"use client";

// One floating bar: mark, the two places to go (current one marked), the live
// chain chip, and the way into the app. Transparent at the top of the page;
// a solid floating bar once you scroll.
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FeedPill } from "@/components/feed/FeedPill";

const NAV = [
  { href: "/", label: "How it works" },
  { href: "/app", label: "Swap" },
  { href: "/docs", label: "Docs" },
];

export function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const inApp = path?.startsWith("/app");

  return (
    <header className="fixed inset-x-0 top-0 z-30 px-3 pt-3 sm:px-5">
      <div
        className={`mx-auto grid h-14 max-w-[1400px] grid-cols-[1fr_auto] items-center gap-3 rounded-2xl sm:grid-cols-[1fr_auto_1fr] border pl-4 pr-2 transition-[background-color,border-color,box-shadow] duration-300 ${
          scrolled || inApp
            ? "border-line bg-bg/75 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.8)] backdrop-blur-md"
            : "border-transparent bg-transparent"
        }`}
      >
        <Link href="/" className="flex shrink-0 items-center gap-2.5 justify-self-start" aria-label="TwoPeek home">
          <Image src="/logo/TwoPeek-logo-light.svg" alt="" width={18} height={25} priority />
          <span className="font-display text-[17px] font-semibold tracking-tight">TwoPeek</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
          {NAV.map((n) => {
            const on = n.href === "/" ? path === "/" : path?.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`relative rounded-full px-3.5 py-1.5 text-sm transition ${on ? "text-text" : "text-muted hover:text-text"}`}
              >
                {n.label}
                {on && <span className="absolute inset-x-3.5 -bottom-[3px] h-px bg-gradient-to-r from-leader-a-glow to-leader-b-glow" aria-hidden />}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-self-end gap-1.5">
          <FeedPill />
          {!inApp && (
            <Link
              href="/app"
              className="whitespace-nowrap rounded-full bg-text px-3.5 py-2 font-display text-sm font-semibold text-bg sm:px-4 transition hover:bg-price active:scale-[0.97]"
            >
              Launch app
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
