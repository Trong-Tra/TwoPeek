"use client";

import type { Look } from "./CandleChart";

const ICONS: Record<Look, string> = {
  candles: "M6 2.5v3M6 13.5v4M4 5.5h4v8H4zM14 3.5v3M14 11.5v4M12 6.5h4v5h-4z",
  line: "M2.5 14 7 8.5l4 3.5 6.5-7.5",
};

/** Switches the chart between candles and a line. It shows the style you'd get, and the icons turn over as the chart does. */
export function LookButton({ look, onChange }: { look: Look; onChange: (look: Look) => void }) {
  const other = look === "candles" ? "line" : "candles";
  const says = other === "line" ? "Show as a line" : "Show as candles";
  return (
    <button
      type="button"
      onClick={() => onChange(other)}
      aria-label={says}
      title={says}
      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-mist text-text transition-[scale,background-color] duration-300 hover:bg-line focus-visible:outline-2 focus-visible:outline-ink active:scale-90"
    >
      {(["candles", "line"] as const).map((l) => (
        <svg
          key={l}
          viewBox="0 0 20 20"
          className={`col-start-1 row-start-1 size-5 [transition:opacity_.35s,scale_.5s_cubic-bezier(.34,1.35,.5,1),rotate_.5s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${l === other ? "" : `scale-50 opacity-0 ${l === "line" ? "rotate-90" : "-rotate-90"}`}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d={ICONS[l]} />
        </svg>
      ))}
    </button>
  );
}
