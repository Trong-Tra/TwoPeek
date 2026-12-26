"use client";

import { useScroll } from "motion/react";
import { lazy, useRef } from "react";
import { Stage } from "./film/Stage";
import { Pill } from "./Pill";
import { Rise, Words } from "./Reveal";
import { DISPLAY, GUTTER, LEAD } from "./type";

const HeroScene = lazy(() => import("./film/HeroScene"));

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  return (
    <section ref={ref} data-stop="Start" className="relative h-[100svh] min-h-[640px] overflow-hidden bg-[radial-gradient(90%_80%_at_60%_38%,var(--stage))]">
      <h1
        className={`${DISPLAY} relative pt-24 text-[clamp(3.3rem,min(11vw,24vh),14rem)] [text-wrap:wrap]! max-lg:max-w-[9ch] sm:pt-28 lg:pt-[max(4.75rem,10.5vh)] lg:leading-[0.92] ${GUTTER} max-lg:box-content`}
      >
        <span className="lg:block lg:whitespace-nowrap">
          <Words text="Nobody gets more" now delay={0.75} />{" "}
        </span>
        <span className="lg:block lg:whitespace-nowrap">
          <Words text="than a peek." now delay={0.95} />
        </span>
      </h1>
      {/* In front of the headline: orders and shadows pass over the letters. */}
      <div className="pointer-events-none absolute inset-0">
        <Stage flat="right-[10%]">{(s) => <HeroScene p={scrollYProgress} {...s} />}</Stage>
      </div>
      <Rise now delay={1.3} className={`relative mt-5 lg:absolute lg:bottom-12 lg:left-0 lg:mt-0 ${GUTTER}`}>
        <p className={`max-w-[34ch] sm:max-w-[40ch] ${LEAD}`}>
          TwoPeek is a sealed batch auction on Solana. No one can read your order while the batch is open, and every order that fills gets the same
          price.
        </p>
        <div className="mt-6 flex items-center gap-6 sm:mt-7">
          <Pill href="/app">Open the app</Pill>
          <a href="#how" className="text-[17px] font-medium underline decoration-text/30 underline-offset-[6px] transition hover:decoration-text">
            See how it works
          </a>
        </div>
      </Rise>
    </section>
  );
}
