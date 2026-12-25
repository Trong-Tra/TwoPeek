"use client";

// Building blocks for a docs page. Pages are plain TSX made of these, so an
// update is an edit to one file.
import Link from "next/link";
import { useState, type ReactNode } from "react";

export function DocPage({
  title,
  lead,
  children,
}: {
  title: string;
  lead: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="max-w-[760px]">
      <p className="flex items-center gap-2 text-[15px] text-muted">
        <Link href="/docs" className="hover:text-text">
          Docs
        </Link>
        <span aria-hidden>›</span>
        <span className="text-text/80">{title}</span>
      </p>
      <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.02em] sm:text-6xl">
        {title}
      </h1>
      <p className="mt-6 text-lg leading-relaxed text-muted sm:text-xl">
        {lead}
      </p>
      <CopyLink />
      <div className="mt-6">{children}</div>
    </article>
  );
}

function CopyLink() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard
          ?.writeText(location.href.split("#")[0])
          .then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          });
      }}
      className="mt-8 inline-flex items-center gap-2.5 rounded-xl border border-line px-4 py-2.5 text-[15px] text-text/85 transition-colors hover:border-muted hover:text-text"
    >
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
        <rect
          x="5"
          y="5"
          width="9"
          height="9"
          rx="2"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
        />
        <path
          d="M11 3.5V3a1.5 1.5 0 0 0-1.5-1.5h-6A1.5 1.5 0 0 0 2 3v6a1.5 1.5 0 0 0 1.5 1.5H4"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
        />
      </svg>
      <span aria-live="polite">{done ? "Copied" : "Copy link"}</span>
    </button>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="pt-14">
      <h2
        id={id}
        className="scroll-mt-24 font-display text-3xl font-semibold tracking-[-0.01em] sm:text-[2.6rem]"
      >
        <a href={`#${id}`} className="hover:text-text/80">
          {title}
        </a>
      </h2>
      <div className="mt-5 space-y-5 text-[17px] leading-[1.75] text-text/85">
        {children}
      </div>
    </section>
  );
}

export function Quote({ children }: { children: ReactNode }) {
  return (
    <blockquote className="border-l-2 border-leader-b-glow py-1 pl-6 text-[18px] text-text">
      {children}
    </blockquote>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-[15px] leading-relaxed text-muted">{children}</p>;
}

export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-leader-b-glow underline-offset-4 hover:underline"
    >
      {children}
    </a>
  );
}

/** A list of done / not-yet items. */
export function Checklist({
  items,
}: {
  items: { done: boolean; text: ReactNode }[];
}) {
  return (
    <ul className="space-y-3">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3">
          <span
            className={`mt-1.5 grid size-5 shrink-0 place-items-center rounded-full border text-[11px] ${it.done ? "border-leader-b-glow bg-leader-b-glow/15 text-leader-b-glow" : "border-dashed border-muted text-muted"}`}
            aria-label={it.done ? "done" : "not yet"}
          >
            {it.done ? "✓" : ""}
          </span>
          <span>{it.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Label / value rows. */
export function Facts({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line rounded-2xl border border-line text-[15px]">
      {rows.map(([k, v], i) => (
        <div
          key={i}
          className="grid gap-1 px-5 py-3.5 sm:grid-cols-[180px_1fr] sm:gap-6"
        >
          <dt className="text-muted">{k}</dt>
          <dd className="text-text">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
