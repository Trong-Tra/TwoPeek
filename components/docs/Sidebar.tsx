"use client";

// The docs' pages down the left. The page you are on opens to its sections,
// and a marker slides to the one being read. The search box above them stands
// level with the header. On a phone it folds into one
// "Docs" menu above the page.
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { limit } from "../landing/stops";
import { GROUPS, href, type DocPage } from "./nav";
import { Search } from "./Search";

/** The last section whose top has passed the upper third of the window. */
function useReading(ids: string[]): string | undefined {
  const [id, setId] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!ids.length) return;
    const read = () => {
      const line = innerHeight / 3;
      const passed = ids.filter((i) => (document.getElementById(i)?.getBoundingClientRect().top ?? Infinity) <= line);
      setId(scrollY > 0 && scrollY >= limit() - 2 ? ids[ids.length - 1] : passed.at(-1));
    };
    read();
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", read);
    return () => {
      removeEventListener("scroll", read);
      removeEventListener("resize", read);
    };
  }, [ids]);
  return id;
}

const ITEM = "block rounded-lg py-1 text-base font-medium transition-[color,translate] duration-300 focus-visible:outline-2 focus-visible:outline-ink";

function Sections({ page, reading }: { page: DocPage; reading?: string }) {
  if (!page.sections.length) return null;
  return (
    <ul className="mb-2 ml-3 border-l border-line pl-3">
      {page.sections.map((s) => {
        const on = s.id === reading;
        return (
          <li key={s.id} className="relative">
            {on && (
              <motion.span layoutId="docs-reading" transition={{ type: "spring", stiffness: 380, damping: 34 }} className="absolute inset-y-1 -left-[14px] w-[3px] rounded-full bg-ink" aria-hidden />
            )}
            <a href={`#${s.id}`} aria-current={on ? "location" : undefined} className={`${ITEM} text-[15px] leading-snug ${on ? "text-text" : "text-muted hover:text-text"}`}>
              {s.title}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function List({ current, reading }: { current: string; reading?: string }) {
  return GROUPS.map((g) => (
    <div key={g.group}>
      <p className="text-sm text-muted">{g.group}</p>
      <ul className="mt-1">
        {g.pages.map((p) => {
          const on = p.slug === current;
          return (
            <li key={p.slug}>
              <Link href={href(p.slug)} aria-current={on ? "page" : undefined} className={`${ITEM} ${on ? "text-text" : "text-muted hover:translate-x-1 hover:text-text"}`}>
                {p.title}
              </Link>
              {on && <Sections page={p} reading={reading} />}
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

export function Sidebar({ current }: { current: string }) {
  const page = GROUPS.flatMap((g) => g.pages).find((p) => p.slug === current);
  const [ids] = useState(() => page?.sections.map((s) => s.id) ?? []);
  const reading = useReading(ids);
  return (
    <>
      <nav aria-label="Docs" className="sticky top-0 z-20 hidden h-svh flex-col self-start pt-4 lg:flex">
        <Search current={current} />
        <div className="mt-7 flex min-h-0 grow flex-col gap-5 overflow-y-auto overscroll-contain pb-8 pl-4 [scrollbar-width:none]">
          <List current={current} reading={reading} />
        </div>
      </nav>
      <details className="mt-24 rounded-[28px] bg-mist px-5 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-medium [&::-webkit-details-marker]:hidden">
          <span>
            Docs <span className="text-muted">· {page?.title}</span>
          </span>
          <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
            <path d="M4 7l6 6 6-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <nav aria-label="Docs" className="pb-5">
          <Search current={current} />
          <div className="mt-7 grid gap-6 px-4 sm:grid-cols-2">
            <List current={current} />
          </div>
        </nav>
      </details>
    </>
  );
}
