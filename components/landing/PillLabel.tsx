import type { ReactNode } from "react";

// `translate`, not `transform`: Tailwind moves things with the translate property.
const MOVE = "transition-[translate,opacity] duration-600 ease-[cubic-bezier(0.45,0,0.15,1)] motion-reduce:transition-none";
const LABEL = { away: "", out: "-translate-x-[0.6em]", hover: "group-hover:-translate-x-[0.6em] group-focus-visible:-translate-x-[0.6em] group-disabled:translate-x-0" };
const ARROW = {
  away: "-translate-x-[0.7em] opacity-0",
  out: "",
  hover:
    "-translate-x-[0.7em] opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 group-disabled:opacity-0",
};

/**
 * A button's label and its hover: the label steps left and an arrow slides in
 * after it. Follows the pointer over the nearest `group`, or `open` when given.
 */
export function PillLabel({ children, open }: { children: ReactNode; open?: boolean }) {
  const look = open === undefined ? "hover" : open ? "out" : "away";
  return (
    <span className="relative inline-block align-top">
      <span className={`block ${MOVE} ${LABEL[look]}`}>{children}</span>
      <svg viewBox="0 0 16 16" aria-hidden className={`absolute left-full top-1/2 -ml-[0.25em] size-[0.85em] -translate-y-1/2 ${MOVE} ${ARROW[look]}`}>
        <path d="M1.5 8h12M8.5 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
