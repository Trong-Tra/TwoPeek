"use client";

// Search over the docs. Titles come from nav.ts; the words on each page are
// read from the pages themselves the first time the box is used, so there is
// no separate index to keep in step.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QUESTIONS, questionId } from "@/lib/questions";
import { goTo, useArrival } from "./goTo";
import { PAGES, href } from "./nav";
import { Hint, Mark } from "./SearchMotion";
import { EASE } from "../landing/type";

type Entry = { slug: string; id?: string; page: string; title: string; text: string };

/** Every page, section and question by title, before the pages' text has arrived. */
const TITLES: Entry[] = PAGES.flatMap((p) => [
  { slug: p.slug, page: "Page", title: p.title, text: p.lead },
  ...p.sections.map((s) => ({ slug: p.slug, id: s.id, page: p.title, title: s.title, text: "" })),
  ...(p.slug === "questions" ? QUESTIONS.map(([q, a]) => ({ slug: p.slug, id: questionId(q), page: p.title, title: q, text: a })) : []),
]);
const MOST = 6;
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
        doc.querySelectorAll("p, li, td, th, h2, h3, dt, dd, pre, summary, div, a:not(p a), span:not(:is(p, h1, h2, h3) span)").forEach((el) => el.append(" "));
        const textOf = (el: Element | null | undefined, drop = "") => {
          el?.querySelectorAll(`script, style, button, nav, header${drop}`).forEach((x) => x.remove());
          return squash(el?.textContent ?? "");
        };
        return own.map((e) => {
          if (e.id) return { ...e, text: textOf(doc.getElementById(e.id), ", h2") };
          return own.length > 1 ? e : { ...e, text: `${e.text} ${textOf(doc.querySelector("article"))}` };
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
  if (!hit) return text ? <>{text.slice(0, 90)}…</> : null;
  const from = hit.at < 24 ? 0 : text.lastIndexOf(" ", hit.at - 14) + 1;
  const end = hit.at + hit.w.length;
  return (
    <>
      {from > 0 && "…"}
      {text.slice(from, hit.at)}
      <span className="text-text">{text.slice(hit.at, end)}</span>
      {text.slice(end, end + 90)}
    </>
  );
}

/** The box unrolls from its magnifier once a visit, not on every docs page. */
let arrived = false;

/**
 * The search box: flat and plain. Typing makes it
 * wider and it opens downwards to the results, over the page. On a phone it
 * keeps its width and pushes the list of pages down.
 */
export function Search({ current }: { current: string }) {
  const id = useId();
  const router = useRouter();
  const still = useReducedMotion() ?? false;
  const [first] = useState(() => !arrived);
  const [query, setQuery] = useState("");
  /** The last words typed, so the results stay in place while the box closes. */
  const [shown, setShown] = useState("");
  const [inside, setInside] = useState(false);
  /** Goes up each time the box opens, so the results arrive afresh. */
  const [round, setRound] = useState(0);
  const [at, setAt] = useState(0);
  const [entries, setEntries] = useState(TITLES);
  const [tall, setTall] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const found = find(entries, shown);
  const typed = query.trim() !== "";
  const open = typed && inside;
  const to = (e: Entry) => (e.id ? (e.slug === current ? `#${e.id}` : `${href(e.slug)}#${e.id}`) : href(e.slug));

  useArrival(current);
  useEffect(() => {
    arrived = true;
  }, []);

  /** Named after the page and section: a row on its way out must not share an id with a new one. */
  const rowId = (e?: Entry) => (e ? `${id}-${e.slug}-${e.id ?? ""}` : "");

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

  // The height the box opens to, so it can ease there as results come and go.
  useEffect(() => {
    const el = results.current;
    if (!el) return;
    const o = new ResizeObserver(() => setTall(el.offsetHeight));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const type = (words: string) => {
    setQuery(words);
    setAt(0);
    if (!typed && words.trim()) setRound(round + 1);
    if (words.trim()) setShown(words);
  };
  /** Closes the box and glides to the result. A new tab, or reduced motion, is left to the browser. */
  const choose = (e: MouseEvent, entry: Entry) => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (!still) {
      e.preventDefault();
      goTo(entry, current, router.push);
    }
    setQuery("");
    box.current?.blur();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (typed) setQuery("");
      else box.current?.blur();
    } else if (open && found.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setAt((at + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length);
    } else if (open && found[at] && e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      document.getElementById(rowId(found[at]))?.click();
    }
  };

  return (
    <div role="search" className="relative z-20 shrink-0 lg:h-[52px]">
      {/* Fades the page back, so the box stands clear of it. */}
      <div className={`pointer-events-none fixed inset-0 bg-white/85 transition-opacity duration-500 max-lg:hidden ${open ? "" : "opacity-0"}`} aria-hidden />
      <motion.div
        layoutRoot
        className={`overflow-hidden rounded-[26px] bg-white transition-[width] duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none motion-reduce:transition-none lg:absolute lg:left-0 lg:top-0 lg:bg-mist ${first ? "lg:animate-[docs-unroll_0.9s_0.5s_cubic-bezier(0.22,1,0.36,1)_backwards]" : ""} ${open ? "lg:w-[27rem]" : "lg:w-full"}`}
      >
        <label className="flex h-[52px] cursor-text items-center gap-3 pl-4 pr-2.5">
          <svg viewBox="0 0 20 20" className={`size-[18px] shrink-0 transition-colors duration-300 ${inside ? "text-text" : "text-muted"}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M13 13l4 4" />
          </svg>
          <span className="relative h-full min-w-0 grow">
            <Hint waiting={!inside && !typed} hidden={query !== ""} />
            <input
              ref={box}
              value={query}
              onFocus={() => {
                setInside(true);
                void readPages().then(setEntries);
              }}
              onBlur={() => setInside(false)}
              onChange={(e) => type(e.target.value)}
              onKeyDown={onKeyDown}
              role="combobox"
              aria-expanded={open}
              aria-controls={`${id}-list`}
              aria-activedescendant={open && found.length ? rowId(found[at]) : undefined}
              aria-autocomplete="list"
              aria-label="Search docs"
              autoComplete="off"
              spellCheck={false}
              className="relative h-full w-full bg-transparent text-base font-medium outline-none"
            />
          </span>
          <span className="relative grid size-8 shrink-0 place-items-center">
            <kbd className={`grid size-6 place-items-center rounded-lg bg-white font-sans text-[13px] font-medium text-muted transition-opacity duration-300 max-lg:hidden ${inside || typed ? "opacity-0" : ""}`} aria-hidden>
              /
            </kbd>
            <button
              type="button"
              aria-label="Clear search"
              tabIndex={typed ? 0 : -1}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                setQuery("");
                box.current?.focus();
              }}
              className={`absolute inset-0 grid cursor-pointer place-items-center rounded-full text-muted transition-[opacity,color] duration-300 hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${typed ? "" : "pointer-events-none opacity-0"}`}
            >
              <svg viewBox="0 0 20 20" className="size-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </span>
        </label>
        <p className="sr-only" aria-live="polite">
          {typed ? `${found.length || "No"} result${found.length === 1 ? "" : "s"}` : ""}
        </p>
        {/* Pressing a result must not take focus from the box, or it closes before the click. */}
        <div
          inert={!open}
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          style={{ height: open ? tall : 0 }}
          className={`overflow-hidden transition-[height,opacity] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none duration-[600ms] ${open ? "" : "opacity-0"}`}
        >
          {/* Laid out at its open width, so lines don't rewrap while the box widens. */}
          <div ref={results} className="px-2 pb-2 pt-1 lg:w-[27rem]">
            {found.length ? (
              <ul key={round} ref={list} id={`${id}-list`} role="listbox" aria-label="Results" className="relative">
                <Mark list={list} at={rowId(found[at])} on={found.map(rowId).join()} />
                <AnimatePresence mode="popLayout">
                  {found.map((e, i) => (
                    <motion.li
                      key={`${e.slug}#${e.id ?? ""}`}
                      role="presentation"
                      layout={still ? false : "position"}
                      initial={still ? false : { opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE, delay: 0.04 + i * 0.035 } }}
                      exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ duration: 0.45, ease: EASE }}
                      className="relative"
                    >
                      <Link
                        id={rowId(e)}
                        role="option"
                        aria-selected={i === at}
                        tabIndex={-1}
                        href={to(e)}
                        onClick={(ev) => choose(ev, e)}
                        onPointerMove={() => setAt(i)}
                        className="block px-3.5 py-2.5"
                      >
                        <span className="flex items-baseline justify-between gap-4">
                          <span className="truncate font-medium">{e.title}</span>
                          <span className="shrink-0 text-sm text-muted">{e.page}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-[15px] text-muted">
                          <Snippet text={e.text} query={shown} />
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            ) : (
              <p className="px-3.5 pb-3 pt-1.5 text-[15px] leading-snug text-muted">
                {shown && `Nothing on “${shown.trim()}”. Try one word, like bond or slot.`}
              </p>
            )}
          </div>
        </div>
      </motion.div>
      <style>{"@keyframes docs-unroll{from{width:52px}}"}</style>
    </div>
  );
}
