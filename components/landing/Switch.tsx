"use client";

import { useSlide } from "./useSlide";

type Option<T> = { value: T; text: string };

/** A two-way switch for a choice that changes the order: a black pill slides to the chosen side. Tap a side, or hold and slide. To only change what is shown, use `Segments`. */
export function Switch<T extends string>({ label, options, value, onChange, tone = "bg-surface" }: {
  label: string;
  options: readonly [Option<T>, Option<T>];
  value: T;
  onChange: (v: T) => void;
  tone?: string;
}) {
  const chosen = value === options[1].value ? 1 : 0;
  const { bar, held } = useSlide(2, chosen, (i) => onChange(options[i].value));
  return (
    <div ref={bar} className={`relative grid touch-pan-y select-none [-webkit-touch-callout:none] grid-cols-2 gap-1 rounded-full p-1 ${tone}`} role="radiogroup" aria-label={label}>
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-6px)] rounded-full bg-ink motion-reduce:transition-none ${held === null ? "[transition:translate_.5s_cubic-bezier(.34,1.35,.5,1)]" : "[transition:translate_.12s_ease-out]"}`}
        style={{ translate: `calc((100% + 4px) * ${held ?? chosen})` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`relative cursor-pointer rounded-full px-4 py-2.5 font-medium transition-colors duration-300 ${value === o.value ? "text-white" : "text-muted hover:text-text"}`}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}
