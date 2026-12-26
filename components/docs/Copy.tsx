"use client";

import { useEffect, useState } from "react";

/** Copies text and says so for a moment. */
export function useCopy(): [boolean, (text: string) => void] {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return [done, (text) => void navigator.clipboard.writeText(text).then(() => setDone(true), () => {})];
}

/** A block of code with a copy button. Unlike the rest of the page, its text can be selected. */
export function Code({ name, code }: { name: string; code: string }) {
  const [done, copy] = useCopy();
  return (
    <figure className="min-w-0 overflow-hidden rounded-[28px] bg-mist text-ink">
      <figcaption className="flex items-center justify-between gap-4 py-2 pl-5 pr-2 text-[15px]">
        <span className="text-muted">{name}</span>
        <button
          type="button"
          onClick={() => copy(code)}
          className="grid cursor-pointer overflow-hidden rounded-full bg-white px-4 py-2 font-medium transition-colors duration-300 hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-ink"
        >
          <span className={`col-start-1 row-start-1 transition-[translate,opacity] duration-300 ${done ? "-translate-y-6 opacity-0" : ""}`} aria-hidden={done}>
            Copy
          </span>
          <span className={`col-start-1 row-start-1 transition-[translate,opacity] duration-300 ${done ? "" : "translate-y-6 opacity-0"}`} aria-hidden={!done}>
            Copied
          </span>
          <span className="sr-only" aria-live="polite">{done ? "Copied to the clipboard" : ""}</span>
        </button>
      </figcaption>
      <pre tabIndex={0} aria-label={name} className="cursor-text select-text overflow-x-auto px-5 pb-5 pt-2 font-mono text-[14px] [font-variant-ligatures:none] leading-[1.7] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink">
        <code>
          {code.split("\n").map((line, i) => {
            const at = line.search(/(^|\s)(\/\/|#)/);
            return (
              <span key={i} className="block min-h-[1.7em]">
                {at < 0 ? line : line.slice(0, at)}
                {at >= 0 && <span className="text-muted">{line.slice(at)}</span>}
              </span>
            );
          })}
        </code>
      </pre>
    </figure>
  );
}

/** Copies the address of a section. */
export function CopyLink({ id }: { id: string }) {
  const [done, copy] = useCopy();
  return (
    <button
      type="button"
      aria-label={done ? "Link copied" : "Copy link to this section"}
      onClick={() => copy(`${location.origin}${location.pathname}#${id}`)}
      className="ml-3 inline-grid size-9 cursor-pointer place-items-center rounded-full align-middle text-muted opacity-0 transition-[opacity,background-color,color] duration-300 hover:bg-mist hover:text-text focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ink group-hover:opacity-100"
    >
      <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {done ? <path d="M4 10.5l4 4 8-9" /> : <path d="M8.5 11.5a3.2 3.2 0 0 0 4.6 0l2.6-2.6a3.25 3.25 0 0 0-4.6-4.6l-1 1M11.5 8.5a3.2 3.2 0 0 0-4.6 0l-2.6 2.6a3.25 3.25 0 0 0 4.6 4.6l1-1" />}
      </svg>
    </button>
  );
}
