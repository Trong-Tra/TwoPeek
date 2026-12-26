"use client";

import type { ReactNode } from "react";
import { useSlide } from "@/components/landing/useSlide";

/** A row of choices with a white pill that slides to the chosen one. Tap a choice, or hold and slide. */
export function Segments<T extends string | number>({ label, options, value, onChange, tone = "bg-mist", small = false }: {
  label: string;
  /** With an `icon`, the text is only read aloud. */
  options: readonly { value: T; text: string; icon?: ReactNode }[];
  /** Null when nothing in the row is chosen. */
  value: T | null;
  onChange: (v: T) => void;
  tone?: string;
  /** For small icons in a tight spot. */
  small?: boolean;
}) {
  const at = options.findIndex((o) => o.value === value);
  const { bar, held } = useSlide(options.length, at, (i) => onChange(options[i].value));
  return (
    <div ref={bar} className={`relative grid touch-pan-y select-none [-webkit-touch-callout:none] auto-cols-fr grid-flow-col rounded-full p-1 ${tone}`} role="radiogroup" aria-label={label}>
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 rounded-full bg-white motion-reduce:transition-none ${held === null ? "[transition:transform_.5s_cubic-bezier(.34,1.35,.5,1),opacity_.5s]" : "[transition:transform_.12s_ease-out,opacity_.3s]"}`}
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${(held ?? Math.max(0, at)) * 100}%)`, opacity: at < 0 ? 0 : 1 }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          aria-label={o.icon ? o.text : undefined}
          title={o.icon ? o.text : undefined}
          onClick={() => onChange(o.value)}
          className={`relative cursor-pointer whitespace-nowrap rounded-full ${small ? "py-1.5" : "px-3 py-1.5"} text-sm font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-ink ${o.value === value ? "text-text" : "text-muted hover:text-text"}`}
        >
          {o.icon ?? o.text}
        </button>
      ))}
    </div>
  );
}
