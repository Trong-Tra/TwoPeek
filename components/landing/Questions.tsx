"use client";

// What people ask first, one answer open at a time. The answers come from the
// same list as the docs page, which has one question more.
import { useState } from "react";
import { QUESTIONS } from "@/lib/questions";
import { Rise, Words } from "./Reveal";
import { DISPLAY, GUTTER } from "./type";

const MOVE = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:duration-0";

export function Questions() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="questions" data-stop="Fair questions" className={`grid gap-12 bg-mist py-24 sm:py-36 lg:min-h-screen lg:grid-cols-[1fr_1.35fr] lg:gap-16 lg:pb-10 lg:pt-[5.5rem] ${GUTTER}`}>
      <h2 className={`${DISPLAY} max-w-[7ch] text-[clamp(2.7rem,6.4vw,7rem)]`}>
        <Words text="Fair questions." />
      </h2>
      <div className="self-start border-b border-text/15">
        {QUESTIONS.slice(0, 5).map(([question, answer], i) => {
          const on = open === i;
          return (
            <Rise key={question} delay={i * 0.06} className="border-t border-text/15">
              <h3>
                <button
                  type="button"
                  aria-expanded={on}
                  aria-controls={`answer-${i}`}
                  onClick={() => setOpen(on ? null : i)}
                  className="flex w-full cursor-pointer items-center justify-between gap-6 py-6 text-left font-display text-xl font-medium tracking-[-0.025em] focus-visible:outline-2 focus-visible:outline-ink sm:text-[1.7rem]"
                >
                  {question}
                  <svg viewBox="0 0 20 20" className={`size-5 shrink-0 transition-transform ${MOVE} ${on ? "rotate-45" : ""}`} aria-hidden>
                    <path d="M10 2v16M2 10h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </h3>
              <div id={`answer-${i}`} inert={!on} className={`grid transition-[grid-template-rows,opacity] ${MOVE} ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}>
                <div className="overflow-hidden">
                  <p className="max-w-[54ch] pb-8 text-[17px] leading-[1.45] text-pretty text-muted sm:text-xl sm:leading-[1.45]">{answer}</p>
                </div>
              </div>
            </Rise>
          );
        })}
      </div>
    </section>
  );
}
