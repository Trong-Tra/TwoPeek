"use client";

// The language behind the server, in its own world: one black card in Blood's
// colours holds the order Solana's leaders take turns in, and runs through eight slots.
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BLOOD } from "@/lib/blood";
import { SLOT_MS } from "@/lib/questions";
import { Rise, Words } from "../Reveal";
import { CORNER, GUTTER, H2, LEAD, SCREEN } from "../type";
import { BloodMark } from "./Mark";
import { Races, Source } from "./Races";

const K = ({ children }: { children: ReactNode }) => <span style={{ color: BLOOD.red }}>{children}</span>;
const T = ({ children }: { children: ReactNode }) => <span style={{ color: BLOOD.type }}>{children}</span>;
const V = ({ children }: { children: ReactNode }) => <span style={{ color: BLOOD.value }}>{children}</span>;
const F = ({ children }: { children: ReactNode }) => <span style={{ color: BLOOD.name }}>{children}</span>;
const S = ({ children }: { children: ReactNode }) => <span style={{ color: BLOOD.mark }}>{children}</span>;

const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8];
const BEAT_MS = 700;

/** The stamp's edge, uneven by a pixel or so. */
const INK = "polygon(0% 0.2px, 18% 0.5px, 35% 0.4px, 52% 0.5px, 70% 0.5px, 86% 0.1px, calc(100% - 0.0px) 0%, calc(100% - 0.8px) 22%, calc(100% - 0.2px) 45%, calc(100% - 0.2px) 68%, calc(100% - 0.9px) 88%, 100% calc(100% - 0.4px), 82% calc(100% - 0.8px), 64% calc(100% - 0.4px), 47% calc(100% - 0.6px), 30% calc(100% - 0.1px), 14% calc(100% - 0.6px), 0.8px 100%, 0.5px 78%, 0.7px 55%, 0.6px 33%, 0.1px 14%)";

/** Their red stamp behind a piece of code, edges like ink on paper. */
function Stamp({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span className="relative isolate -mx-[0.4ch] px-[0.4ch]">
      <span
        className={`absolute inset-x-0 inset-y-[0.1em] -z-10 origin-left transition-transform duration-300 ease-out ${on ? "scale-x-100" : "scale-x-0"}`}
        style={{ background: BLOOD.red, clipPath: INK }}
      />
      {children}
    </span>
  );
}

/** One arm of the match; the one in use is stamped. */
function Arm({ from, slot, gives }: { from: number; slot: number; gives: string }) {
  const on = slot >= from && slot < from + 4;
  return (
    <>
      {"        "}
      {[0, 1, 2, 3].map((i) => (
        <span key={i}>
          {i > 0 && <S>{" | "}</S>}
          <Stamp on={slot === from + i}>
            <span className="transition-colors duration-200" style={{ color: slot === from + i ? BLOOD.black : BLOOD.value }}>
              {from + i}
            </span>
          </Stamp>
        </span>
      ))}
      <S>{" => "}</S>
      <span className="transition-colors duration-200" style={{ color: on ? BLOOD.name : BLOOD.value }}>
        {gives}
      </span>
    </>
  );
}

export function Blood() {
  const card = useRef<HTMLDivElement>(null);
  const seen = useInView(card, { amount: 0.4 });
  const still = useReducedMotion() ?? false;
  const [slot, setSlot] = useState(1);
  useEffect(() => {
    if (!seen || still) return;
    const id = setInterval(() => setSlot((s) => (s % 8) + 1), BEAT_MS);
    return () => clearInterval(id);
  }, [seen, still]);
  const line = (n: number, code: ReactNode) => (
    <span key={n} className="block">
      <span className="mr-[2.5ch] hidden w-[2ch] sm:inline-block text-right" style={{ color: "#4d4d4d" }}>
        {n}
      </span>
      {code}
    </span>
  );
  return (
    <section data-stop="Built with Blood" className={`relative grid gap-12 bg-bg lg:grid-cols-[1fr_1.12fr] lg:gap-16 ${SCREEN} ${GUTTER}`}>
      <div className="flex flex-col justify-between gap-10 lg:py-6">
        <h2 className={`${H2} max-w-[13ch]`}>
          <Words text="Built with Blood, because it’s fast." />
        </h2>
        <Rise className="max-w-[44ch]">
          <p className={LEAD}>
            A Solana slot lasts {SLOT_MS / 1000} seconds. We’re writing the server that follows every one of them in Blood, a new language that compiles to native
            code. Here is Solana’s turn order in it: four slots for one leader, four for the next.
          </p>
          <Source className="mt-4" />
        </Rise>
      </div>
      <div className="flex min-w-0 flex-col justify-between gap-8 lg:pb-2">
        <div ref={card} className={`flex min-h-0 flex-1 flex-col overflow-hidden ${CORNER} p-6 sm:p-8`} style={{ background: BLOOD.black, color: BLOOD.text }}>
          <div className="flex items-center justify-between" style={{ color: BLOOD.red }}>
            <BloodMark className="h-7 text-[28px] sm:h-8 sm:text-[32px]" />
            <span className="font-mono text-[13px]" style={{ color: BLOOD.mark }}>
              turns.blood
            </span>
          </div>
          <pre className="my-auto overflow-x-auto py-6 font-mono text-[11px] leading-[1.75] [font-variant-ligatures:none] [scrollbar-width:none] sm:text-[15px] lg:py-3 lg:text-[clamp(13px,min(2.5vh,1.25vw),21px)]">
            <code>
              {[
                <>
                  <K>type</K> Slot <S>=</S> <T>u8</T> <K>where</K> <K>self</K> <S>{">="}</S> <V>1</V> <S>&&</S> <K>self</K> <S>{"<="}</S> <V>8</V>
                </>,
                " ",
                <>
                  <K>fn</K> <F>leader</F>
                  <S>(</S>slot<S>:</S> <T>Slot</T>
                  <S>) -&gt;</S> <T>str</T> <S>{"{"}</S>
                </>,
                <>
                  {"    "}
                  <K>match</K> slot <S>{"{"}</S>
                </>,
                <Arm key="a" from={1} slot={slot} gives={'"A"'} />,
                <Arm key="b" from={5} slot={slot} gives={'"B"'} />,
                <S key="c">{"    }"}</S>,
                <S key="d">{"}"}</S>,
              ].map((c, i) => line(i + 1, c))}
            </code>
          </pre>
          <div className="flex items-end justify-between gap-6 font-mono text-[13px]" aria-hidden>
            <span className="grid grid-cols-8 gap-1.5">
              {SLOTS.map((s) => (
                <span key={s} className="h-2 w-5 transition-colors duration-200 sm:w-8" style={{ background: s === slot ? BLOOD.red : s < slot ? "#8d8b88" : "#2b2b2b" }} />
              ))}
            </span>
            <span className="whitespace-nowrap">
              <span style={{ color: BLOOD.mark }}>leader({slot}) = </span>
              <span style={{ color: BLOOD.name }}>{slot > 4 ? "B" : "A"}</span>
            </span>
          </div>
        </div>
        <Races />
      </div>
    </section>
  );
}
