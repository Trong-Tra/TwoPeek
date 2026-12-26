"use client";

/** A row of choices with a white pill that slides to the chosen one. */
export function Segments<T extends string | number>({ label, options, value, onChange, tone = "bg-mist" }: {
  label: string;
  options: readonly { value: T; text: string }[];
  /** Null when nothing in the row is chosen. */
  value: T | null;
  onChange: (v: T) => void;
  tone?: string;
}) {
  const at = options.findIndex((o) => o.value === value);
  return (
    <div className={`relative grid auto-cols-fr grid-flow-col rounded-full p-1 ${tone}`} role="radiogroup" aria-label={label}>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-white transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.34,1.35,0.5,1)] motion-reduce:transition-none"
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${Math.max(0, at) * 100}%)`, opacity: at < 0 ? 0 : 1 }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-ink ${o.value === value ? "text-text" : "text-muted hover:text-text"}`}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}
