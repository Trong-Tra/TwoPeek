"use client";

// The list of sections beside the text. A marker slides to the one
// being read.
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { limit } from "../landing/stops";
import { CONTENTS, IDS } from "./sections";

/** The last section whose top has passed the upper third of the window. */
function useReading(): string {
  const [id, setId] = useState(IDS[0]);
  useEffect(() => {
    const read = () => {
      const line = innerHeight / 3;
      const passed = IDS.filter((i) => (document.getElementById(i)?.getBoundingClientRect().top ?? Infinity) <= line);
      setId(scrollY > 0 && scrollY >= limit() - 2 ? IDS[IDS.length - 1] : (passed.at(-1) ?? IDS[0]));
    };
    read();
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", read);
    return () => {
      removeEventListener("scroll", read);
      removeEventListener("resize", read);
    };
  }, []);
  return id;
}

function List({ reading }: { reading?: string }) {
  return CONTENTS.map((g) => (
    <div key={g.group}>
      <p className="text-[15px] text-muted sm:text-base">{g.group}</p>
      <ul className="mt-1.5">
        {g.items.map((i) => {
          const on = i.id === reading;
          return (
            <li key={i.id} className="relative">
              {on && (
                <motion.span layoutId="reading" transition={{ type: "spring", stiffness: 380, damping: 34 }} className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-ink" aria-hidden />
              )}
              <a
                href={`#${i.id}`}
                aria-current={on ? "location" : undefined}
                className={`block rounded-lg py-1.5 text-[17px] font-medium transition-[color,translate] duration-300 focus-visible:outline-2 focus-visible:outline-ink ${on ? "translate-x-4 text-text" : "text-muted hover:text-text"}`}
              >
                {i.text}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

export function Contents() {
  const reading = useReading();
  return (
    <>
      <nav aria-label="On this page" className="sticky top-0 hidden h-svh flex-col gap-6 self-start overflow-y-auto pb-8 pt-8 [scrollbar-width:none] lg:flex">
        <List reading={reading} />
      </nav>
      <details className="rounded-[28px] bg-mist px-5 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-medium [&::-webkit-details-marker]:hidden">
          On this page
          <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
            <path d="M4 7l6 6 6-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <nav aria-label="On this page" className="grid grid-cols-2 gap-6 pb-5">
          <List />
        </nav>
      </details>
    </>
  );
}
