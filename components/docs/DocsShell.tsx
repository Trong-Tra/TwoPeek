"use client";

// Docs frame: a top bar of tabs, a left sidebar of every page's sections, and
// "On this page" on the right. The section you are reading is lit in both.
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { DOCS, pageOf } from "@/lib/docs/nav";

/** The id of the last h2 that has scrolled under the top bar. */
function useActiveSection(path: string) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const heads = Array.from(
      document.querySelectorAll<HTMLElement>("main h2[id]"),
    );
    const pick = () => {
      let id = heads[0]?.id ?? null;
      for (const h of heads) if (h.getBoundingClientRect().top < 140) id = h.id;
      // At the bottom of the page, the last section is the one being read.
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4
      )
        id = heads.at(-1)?.id ?? id;
      setActive(id);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    return () => window.removeEventListener("scroll", pick);
  }, [path]);
  return active;
}

export function DocsShell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "/docs";
  const page = pageOf(path) ?? DOCS[0];
  const active = useActiveSection(path);
  const [menu, setMenu] = useState(false);

  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="flex h-16 items-center gap-8 px-5 lg:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label="TwoPeek home"
          >
            <Image
              src="/logo/TwoPeek-logo-light.svg"
              alt=""
              width={17}
              height={24}
            />
            <span className="font-display text-lg font-semibold tracking-tight">
              TwoPeek
            </span>
            <span className="font-mono text-[11px] tracking-[0.25em] text-muted">
              DOCS
            </span>
          </Link>
          <nav
            aria-label="Docs"
            className="hidden h-full items-stretch gap-7 md:flex"
          >
            {DOCS.map((d) => {
              const on = d.href === page.href;
              return (
                <Link
                  key={d.href}
                  href={d.href}
                  aria-current={on ? "page" : undefined}
                  className={`relative flex items-center text-[15px] transition-colors ${on ? "text-text" : "text-muted hover:text-text"}`}
                >
                  {d.tab}
                  {on && (
                    <span
                      className="absolute inset-x-0 -bottom-px h-0.5 bg-leader-b-glow"
                      aria-hidden
                    />
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/app"
              className="hidden rounded-xl border border-line px-4 py-2 text-sm text-text/85 transition-colors hover:border-muted hover:text-text sm:block"
            >
              Open app ↗
            </Link>
            <button
              type="button"
              className="rounded-lg border border-line px-3 py-2 text-sm text-text/85 md:hidden"
              aria-expanded={menu}
              aria-controls="docs-nav"
              onClick={() => setMenu((m) => !m)}
            >
              {menu ? "Close" : "Menu"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)_240px]">
        <aside
          id="docs-nav"
          className={`${menu ? "block" : "hidden"} border-b border-line px-5 py-8 md:sticky md:top-16 md:block md:h-[calc(100vh-4rem)] md:overflow-y-auto md:border-b-0 md:pl-8`}
        >
          {DOCS.map((d) => (
            <div key={d.href} className="mb-8">
              <p className="mb-2 px-3 font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
                {d.tab}
              </p>
              <ul>
                {d.sections.map((s) => {
                  const on = d.href === page.href && active === s.id;
                  return (
                    <li key={s.id}>
                      <Link
                        href={`${d.href}#${s.id}`}
                        onClick={() => setMenu(false)}
                        className={`block rounded-lg px-3 py-2 text-[15px] transition-colors ${on ? "bg-surface text-leader-b-glow" : "text-text/70 hover:text-text"}`}
                      >
                        {s.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </aside>

        <main className="min-w-0 px-5 pb-32 pt-10 sm:px-10 lg:px-16">
          {children}
        </main>

        <nav aria-label="On this page" className="hidden xl:block">
          <div className="sticky top-16 py-10 pr-8">
            <p className="flex items-center gap-2 text-sm text-text">
              <svg
                viewBox="0 0 16 16"
                className="size-4 text-muted"
                aria-hidden
              >
                <path
                  d="M2 4h12M2 8h8M2 12h10"
                  stroke="currentColor"
                  strokeWidth={1.4}
                  strokeLinecap="round"
                />
              </svg>
              On this page
            </p>
            <ul className="mt-5 space-y-3 text-sm">
              {page.sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className={`transition-colors ${active === s.id ? "text-leader-b-glow" : "text-muted hover:text-text"}`}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
    </div>
  );
}
