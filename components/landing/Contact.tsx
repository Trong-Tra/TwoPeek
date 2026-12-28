"use client";

// Two ways to reach us, as the two leaves of the logo's door. Point at one and
// black pours out of the keyhole between them until it fills that leaf.
import { EMAIL, X, type Contact as Way } from "@/lib/contacts";
import { KeyholeMark } from "./KeyholeMark";
import { Rise, Words } from "./Reveal";
import { CORNER, GUTTER, H2, LEAD, NUMBER, SCREEN } from "./type";

const MOVE = "duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:duration-0";

const LOGOS = {
  // The X mark, from Simple Icons (CC0).
  x: <path fill="currentColor" d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z" />,
  mail: <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M3.5 4h17A2.5 2.5 0 0 1 23 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 1 17.5v-11A2.5 2.5 0 0 1 3.5 4ZM1.8 6l8.6 6.6a2.6 2.6 0 0 0 3.2 0L22.2 6" />,
};

/** What a leaf says; drawn twice, dark on grey and white on the black that covers it. */
function Face({ way, line, logo }: { way: Way; line: string; logo: keyof typeof LOGOS }) {
  return (
    <span className="flex h-full flex-col justify-between gap-10 p-6 sm:p-8 lg:p-10">
      <span className="flex items-start justify-between">
        <svg viewBox="0 0 24 24" className="size-9 lg:size-12" aria-hidden>
          {LOGOS[logo]}
        </svg>
        <svg viewBox="0 0 24 24" className={`size-7 transition-transform lg:size-9 ${MOVE} group-hover:-translate-y-1 group-hover:translate-x-1 group-focus-visible:-translate-y-1 group-focus-visible:translate-x-1`} aria-hidden>
          <path d="M6 18 18 6M8 6h10v10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span>
        <span className="block text-[17px] opacity-65 sm:text-xl">{line}</span>
        <span className={`mt-3 block break-words ${NUMBER} text-[clamp(1.5rem,2.5vw,2.9rem)] leading-[1.05]`}>{way.handle}</span>
      </span>
    </span>
  );
}

function Leaf({ side, ...face }: { side: "left" | "right"; way: Way; line: string; logo: keyof typeof LOGOS }) {
  const { href } = face.way;
  const Tag = href ? "a" : "div";
  // The black starts at the keyhole on a wide screen, and at the arrow when the leaves are stacked.
  const from = side === "left" ? "lg:[--at:100%_50%]" : "lg:[--at:0%_50%]";
  return (
    <Tag
      {...(href ? { href, ...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {}) } : {})}
      className={`group relative block h-full overflow-hidden bg-mist [--at:100%_0%] ${from} ${CORNER} ${href ? "cursor-pointer" : ""} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink`}
    >
      <Face {...face} />
      <span
        aria-hidden
        className={`absolute inset-0 bg-ink text-white transition-[clip-path] ${MOVE} [clip-path:circle(0%_at_var(--at))] group-hover:[clip-path:circle(150%_at_var(--at))] group-focus-visible:[clip-path:circle(150%_at_var(--at))]`}
      >
        <Face {...face} />
      </span>
    </Tag>
  );
}

export function Contact() {
  return (
    <section id="contact" data-stop="Contact" className={`flex flex-col gap-10 bg-bg lg:gap-12 ${SCREEN} ${GUTTER}`}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
        <h2 className={H2}>
          <Words text="Talk to us." />
        </h2>
        <Rise delay={0.1}>
          <p className={`max-w-[34ch] ${LEAD}`}>Ask about the program, the research or the app, or tell us what we got wrong.</p>
        </Rise>
      </div>
      <div className="relative grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <Rise className="min-h-56 lg:min-h-0">
          <Leaf side="left" way={X} line="Message us on X" logo="x" />
        </Rise>
        <Rise delay={0.08} className="min-h-56 lg:min-h-0">
          <Leaf side="right" way={EMAIL} line="Write an email" logo="mail" />
        </Rise>
        {/* The gap between its halves is the gap between the leaves. */}
        <KeyholeMark gap={5} className="pointer-events-none absolute left-1/2 top-1/2 h-[185px] -translate-x-1/2 -translate-y-1/2 max-lg:hidden" />
      </div>
    </section>
  );
}
