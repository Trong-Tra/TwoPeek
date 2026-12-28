"use client";

// Search over the docs. Titles come from nav.ts; the words on each page are
// read from the pages themselves the first time the box is used, so there is
// no separate index to keep in step.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { PAGES, href } from "./nav";

type Entry = { slug: string; id?: string; page: string; title: string; text: string };

/** Every page and section by title, before the pages' text has arrived. */
const TITLES: Entry[] = PAGES.flatMap((p) => [
  { slug: p.slug, page: "Page", title: p.title, text: p.lead },
  ...p.sections.map((s) => ({ slug: p.slug, id: s.id, page: p.title, title: s.title, text: "" })),
]);
const MOST = 8;
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
/** Curly quotes and capitals don't matter to a search. */
const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");

let full: Promise<Entry[]> | null = null;
/** Adds the text on each page. A page that doesn't load keeps its titles. */
function readPages(): Promise<Entry[]> {
  full ??= Promise.all(
    PAGES.map(async (p) => {
      const own = TITLES.filter((e) => e.slug === p.slug);
      try {
        const r = await fetch(href(p.slug));
        if (!r.ok) return own;
        const doc = new DOMParser().parseFromString(await r.text(), "text/html");
        // Paragraphs, cells and items run together in textContent without a gap.
        doc.querySelectorAll("p, li, td, th, h2, h3, dt, dd, pre, summary, div").forEach((el) => el.append(" "));
        const textOf = (el: Element | null | undefined, drop = "") => {
          el?.querySelectorAll(`script, style, button, nav, header${drop}`).forEach((x) => x.remove());
          return squash(el?.textContent ?? "");
        };
        return own.map((e) => {
          if (e.id) return { ...e, text: textOf(doc.getElementById(e.id), ", h2") };
          return p.sections.length ? e : { ...e, text: `${e.text} ${textOf(doc.querySelector("article"))}` };
        });
      } catch {
        return own;
      }
    }),
  ).then((all) => all.flat());
  return full;
}

/** Entries holding every word, titles first. */
function find(entries: Entry[], query: string): Entry[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (e: Entry) => {
    const [title, text] = [plain(e.title), plain(e.text)];
    if (!words.every((w) => title.includes(w) || text.includes(w))) return 0;
    return 1 + words.filter((w) => title.includes(w)).length * 2 + (title.startsWith(words[0]) ? 1 : 0);
  };
  return entries
    .map((e) => ({ e, s: score(e) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, MOST)
    .map((x) => x.e);
}

/** The words around the first match, with the match in black. */
function Snippet({ text, query }: { text: string; query: string }) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const hit = words.map((w) => ({ w, at: plain(text).indexOf(w) })).find((x) => x.at >= 0);
  if (!hit) return text ? <>{text.slice(0, 70)}…</> : null;
  const from = hit.at < 24 ? 0 : text.lastIndexOf(" ", hit.at - 14) + 1;
  const end = hit.at + hit.w.length;
  return (
    <>
      {from > 0 && "…"}
      {text.slice(from, hit.at)}
      <span className="text-text">{text.slice(hit.at, end)}</span>
      {text.slice(end, end + 60)}
    </>
  );
}

/** Moves focus between the results; up from the first goes back to the box. */
function step(e: KeyboardEvent, box: RefObject<HTMLInputElement | null>, list: RefObject<HTMLUListElement | null>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const links = Array.from(list.current?.querySelectorAll("a") ?? []);
  if (!links.length) return;
  e.preventDefault();
  const to = links.indexOf(document.activeElement as HTMLAnchorElement) + (e.key === "ArrowDown" ? 1 : -1);
  if (to < 0) box.current?.focus();
  else links[Math.min(to, links.length - 1)].focus();
}

/** The search box, with `children` (the list of pages) under it until something is typed. */
export function Search({ current, children, list: listClass = "" }: { current: string; children: ReactNode; list?: string }) {
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState(TITLES);
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const found = find(entries, query);
  const searching = query.trim() !== "";

  // "/" goes to the box from anywhere on the page.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || el.closest("input, textarea, select, [contenteditable]")) return;
      if (!box.current?.checkVisibility()) return;
      e.preventDefault();
      box.current.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      role="search"
      className="flex min-h-0 grow flex-col"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setQuery("");
          box.current?.focus();
        } else step(e, box, list);
      }}
    >
      <label className="group/box flex h-[52px] shrink-0 cursor-text items-center gap-2.5 rounded-full bg-mist pl-4 pr-3 -outline-offset-2 transition-colors duration-300 focus-within:bg-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink max-lg:bg-white">
        <svg viewBox="0 0 20 20" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="M13 13l4 4" />
        </svg>
        <input
          ref={box}
          value={query}
          onFocus={() => void readPages().then(setEntries)}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") list.current?.querySelector("a")?.click();
          }}
          placeholder="Search docs"
          aria-label="Search docs"
          autoComplete="off"
          spellCheck={false}
          className="w-full min-w-0 bg-transparent text-base font-medium outline-none placeholder:text-muted"
        />
        <kbd className={`grid size-6 shrink-0 place-items-center rounded-md bg-white font-sans text-[13px] text-muted transition-opacity duration-300 group-focus-within/box:opacity-0 max-lg:hidden ${searching ? "opacity-0" : ""}`} aria-hidden>
          /
        </kbd>
      </label>
      <p className="sr-only" aria-live="polite">
        {searching ? `${found.length || "No"} result${found.length === 1 ? "" : "s"}` : ""}
      </p>
      <div key={searching ? "found" : "pages"} className={`animate-[docs-ease_0.35s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none ${listClass}`}>
        {!searching ? (
          children
        ) : found.length ? (
          <ul ref={list} className="-mx-3">
            {found.map((e) => (
              <li key={`${e.slug}#${e.id ?? ""}`}>
                <Link
                  href={e.id ? (e.slug === current ? `#${e.id}` : `${href(e.slug)}#${e.id}`) : href(e.slug)}
                  onClick={() => setQuery("")}
                  className="block rounded-2xl px-3 py-2.5 transition-colors duration-200 hover:bg-mist focus-visible:bg-mist focus-visible:outline-none"
                >
                  <span className="block text-sm text-muted">{e.page}</span>
                  <span className="block font-medium leading-snug">{e.title}</span>
                  <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted">
                    <Snippet text={e.text} query={query} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] leading-snug text-muted">Nothing on “{query.trim()}”. Try one word, like bond or slot.</p>
        )}
      </div>
      <style>{"@keyframes docs-ease{from{opacity:0;transform:translateY(6px)}}"}</style>
    </div>
  );
}
