"use client";

// The language behind the server, in its own world: one black card in Blood's
// colours. The code on it is a sketch of our idea, not the server's: a batch
// arrives sealed, both halves open at the same moment, all orders get one price.
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BLOOD } from "@/lib/blood";
import { Rise, Words } from "../Reveal";
import { CORNER, GUTTER, H2, LEAD, SCREEN } from "../type";
import { BloodMark } from "./Mark";
import { Races, Source } from "./Races";

const TINT = { key: BLOOD.red, type: BLOOD.type, name: BLOOD.name, mark: BLOOD.mark, text: BLOOD.text } as const;
/** What a piece of code does; it gets the stamp while that runs. */
type Step = "call" | "both" | "open" | "price";
type Bit = [kind: keyof typeof TINT, text: string, runs?: Step];

const CODE: Bit[][] = [
  [["key", "fn "], ["name", "settle", "call"], ["mark", "("], ["text", "batch"], ["mark", ": "], ["type", "Batch"], ["mark", ") -> "], ["type", "Price"]],
  [["key", "    fails"], ["mark", " { "], ["type", "Sealed"], ["mark", " } {"]],
  [["key", "    let"], ["text", " halves "], ["mark", "= "], ["key", "all", "both"], ["mark", " {"]],
  [["mark", "        "], ["name", "open(batch.first)?", "open"], ["mark", ","]],
  [["mark", "        "], ["name", "open(batch.second)?", "open"], ["mark", ","]],
  [["mark", "    }"]],
  [["mark", "    "], ["name", "one_price(halves)", "price"]],
  [["mark", "}"]],
];

/** Eight made-up orders, four in each half, and the price they all get. */
const ORDERS = [142.31, 141.87, 142.05, 142.62, 141.74, 142.18, 141.96, 142.44];
const PRICE = 142.08;

const TICK_MS = 50;
/** When each thing happens, in seconds of a round. */
const AT = { call: 0.8, both: 1.5, open: 2.2, price: 4.4, one: 5.6, seal: 8.8, end: 9.8 };
/** Seconds the code itself takes to come out of its seal, once. */
const DECODE = 1.5;

const CIPHER = "0123456789abcdef#%&*+=?/";
const noise = (a: number, b: number) => CIPHER[Math.abs(Math.imul(a * 31 + 7, 73856093) ^ Math.imul(b + 3, 19349663)) % CIPHER.length];
const share = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));

/** `text` with everything from column `clear` on still in cipher. */
function sealed(text: string, at: number, clear: number, tick: number) {
  return [...text].map((c, i) => (c === " " || at + i < clear ? c : noise(at + i, tick + at))).join("");
}

/** Their red stamp behind a piece of code, edges like ink on paper. */
function Stamp({ on, children }: { on: boolean; children: string }) {
  return (
    <span className="relative isolate">
      <span
        className={`absolute -inset-x-[0.35ch] inset-y-[0.1em] -z-10 origin-left transition-transform duration-500 ease-out ${on ? "scale-x-100" : "scale-x-0"}`}
        style={{ background: BLOOD.red, filter: "url(#blood-ink)" }}
      />
      {children}
    </span>
  );
}

/** One order: cipher while sealed, then its own price, then everyone's. */
function Order({ i, t, tick }: { i: number; t: number; tick: number }) {
  // Both halves open together, one order after another.
  const opens = AT.open + 0.35 + (i % 4) * 0.38;
  const open = share(t, opens, opens + 0.4) * (1 - share(t, AT.seal, AT.seal + 0.5));
  const near = share(t, AT.price + 0.2, AT.one);
  const price = ORDERS[i] + (PRICE - ORDERS[i]) * near * near * (3 - 2 * near);
  const lit = open === 1 && (t < opens + 0.75 || near > 0);
  return (
    <span className="grid gap-1.5">
      <span className="transition-colors duration-300" style={{ color: open < 1 ? "#5c5c5c" : lit ? BLOOD.name : BLOOD.value }}>
        {sealed(price.toFixed(2), i * 9, i * 9 + Math.floor(open * 6), open > 0 && open < 1 ? tick : Math.floor(tick / 5))}
      </span>
      <span className="h-2 transition-colors duration-300" style={{ background: open < 1 ? "#2b2b2b" : lit ? BLOOD.red : "#8d8b88" }} />
    </span>
  );
}

function Card() {
  const card = useRef<HTMLDivElement>(null);
  const seen = useInView(card, { amount: 0.4 });
  const still = useReducedMotion() ?? false;
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    if (!seen || still) return;
    const id = setInterval(() => setTicks((n) => n + 1), TICK_MS);
    return () => clearInterval(id);
  }, [seen, still]);

  const all = (ticks * TICK_MS) / 1000;
  const decoded = still ? 1 : share(all, 0, DECODE);
  // Without motion: the end of the round, everything open at one price.
  const t = still ? AT.one : Math.max(0, all - DECODE) % AT.end;
  const runs: Record<Step, boolean> = {
    call: t >= AT.call && t < AT.both,
    both: t >= AT.both && t < AT.open,
    open: t >= AT.open && t < AT.price,
    price: t >= AT.price && t < AT.seal,
  };
  const said = t >= AT.one && t < AT.seal ? "1 price" : t >= AT.open + 2 && t < AT.seal ? "8 open" : t >= AT.open && t < AT.seal ? "4 + 4" : "8 sealed";
  return (
    <div ref={card} className={`flex min-h-0 flex-1 flex-col overflow-hidden ${CORNER} p-6 sm:p-8`} style={{ background: BLOOD.black, color: BLOOD.text }}>
          <svg width="0" height="0" className="absolute" aria-hidden>
            <filter id="blood-ink" x="-12%" y="-25%" width="124%" height="150%">
              <feTurbulence type="fractalNoise" baseFrequency="0.055 0.085" numOctaves="2" seed="7" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <filter id="blood-mark" x="-6%" y="-6%" width="112%" height="112%">
              <feTurbulence type="fractalNoise" baseFrequency="0.05 0.065" numOctaves="2" seed="3" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </svg>
          <div className="flex items-center justify-between" style={{ color: BLOOD.red }}>
            <BloodMark className="h-7 text-[28px] sm:h-8 sm:text-[32px]" rough="blood-mark" />
            <span className="font-mono text-[13px]" style={{ color: BLOOD.mark }}>
              settle.blood
            </span>
          </div>
          <pre className="my-auto overflow-x-auto py-6 font-mono text-[11px] leading-[1.75] [font-variant-ligatures:none] [scrollbar-width:none] sm:text-[15px] lg:py-3 lg:text-[clamp(13px,min(2.5vh,1.25vw),21px)]">
            <code>
              {CODE.map((line, n) => {
                const starts = line.map((_, k) => line.slice(0, k).reduce((sum, [, text]) => sum + text.length, 0));
                return (
                  <span key={n} className="block">
                    <span className="mr-[2.5ch] hidden w-[2ch] text-right sm:inline-block" style={{ color: "#4d4d4d" }}>
                      {n + 1}
                    </span>
                    {line.map(([kind, text, step], k) => {
                      const code = decoded === 1 ? text : sealed(text, starts[k], Math.floor(decoded * 48 - n * 2), ticks + n * 13);
                      const on = step !== undefined && runs[step];
                      return (
                        <span key={k} className="transition-colors duration-300" style={{ color: on ? BLOOD.black : TINT[kind] }}>
                          {step ? <Stamp on={on}>{code}</Stamp> : code}
                        </span>
                      );
                    })}
                  </span>
                );
              })}
            </code>
          </pre>
          <div className="flex items-end justify-between gap-5 font-mono text-[13px] leading-none tabular-nums lg:gap-8" aria-hidden>
            <span className="grid flex-1 grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-8">
              {ORDERS.map((_, i) => (
                <Order key={i} i={i} t={t} tick={ticks} />
              ))}
            </span>
            <span className="w-[8ch] whitespace-nowrap text-right" style={{ color: said === "1 price" ? BLOOD.name : BLOOD.mark }}>
              {said}
            </span>
          </div>
    </div>
  );
}

export function Blood() {
  return (
    <section data-stop="Built with Blood" className={`relative grid gap-12 bg-bg lg:grid-cols-[1fr_1.12fr] lg:gap-16 ${SCREEN} ${GUTTER}`}>
      <div className="flex flex-col justify-between gap-10 lg:py-6">
        <h2 className={`${H2} max-w-[13ch]`}>
          <Words text="Built with Blood, because it’s fast." />
        </h2>
        <Rise className="max-w-[44ch]">
          <p className={LEAD}>
            A Solana slot lasts 0.4 seconds. We’re writing the server that follows every one of them in Blood, a new language that compiles to native
            code. Here is our idea in it: both halves of a sealed batch open together, and every order gets one price.
          </p>
          <Source className="mt-4" />
        </Rise>
      </div>
      <div className="flex min-w-0 flex-col justify-between gap-8 lg:pb-2">
        <Card />
        <Races />
      </div>
    </section>
  );
}
