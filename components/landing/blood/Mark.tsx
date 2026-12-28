import { DROP, NAME } from "@/lib/blood";

/** Blood's own logo, in whatever colours the text around it has. */
export function BloodMark({ className = "h-[1em]" }: { className?: string }) {
  return (
    <span role="img" aria-label="Blood" className={`inline-flex items-stretch gap-[0.16em] ${className}`}>
      <svg viewBox={DROP.box} className="h-full w-auto fill-current" aria-hidden>
        <path d={DROP.path} />
      </svg>
      <svg viewBox={NAME.box} className="h-full w-auto fill-current" aria-hidden>
        <path d={NAME.path} />
      </svg>
    </span>
  );
}
