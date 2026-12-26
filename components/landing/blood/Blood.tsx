"use client";

// The language behind the server, in its own world: one black card in Blood's
// colours. The code on it is a sketch of our idea, not the server's, and it acts
// that idea out: it bursts into sealed orders, both halves open, one price is left.
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BLOOD } from "@/lib/blood";
import { Rise, Words } from "../Reveal";
import { CORNER, EASE, GUTTER, H2, LEAD, SCREEN } from "../type";
import { openBurst, runBurst, SAYS } from "./burst";
import type { FromBurst, ToBurst } from "./burstWorker";
import { BloodMark } from "./Mark";
import { Races, Source } from "./Races";
import { shoot, type Bit } from "./shoot";

const CODE: Bit[][] = [
  [[BLOOD.red, "let"], [BLOOD.name, " batch"], [BLOOD.mark, " = "], [BLOOD.red, "all"], [BLOOD.mark, " {"]],
  [[BLOOD.name, "  open"], [BLOOD.mark, "("], [BLOOD.value, "first_half"], [BLOOD.mark, ")"], [BLOOD.red, "?"], [BLOOD.mark, ","]],
  [[BLOOD.name, "  open"], [BLOOD.mark, "("], [BLOOD.value, "second_half"], [BLOOD.mark, ")"], [BLOOD.red, "?"], [BLOOD.mark, ","]],
  [[BLOOD.mark, "}"]],
  [[BLOOD.name, "settle"], [BLOOD.mark, "("], [BLOOD.value, "batch"], [BLOOD.mark, ")"]],
];

function Card() {
  const card = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const near = useInView(card, { margin: "120% 0px", once: true });
  const seen = useInView(card, { amount: 0.4 });
  const still = useReducedMotion() ?? false;
  const [flat, setFlat] = useState(false);
  const [says, setSays] = useState(0);
  const [size, setSize] = useState("");
  const turn = useRef<((on: boolean) => void) | null>(null);
  const wanted = useRef(false);
  const plain = still || flat;

  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(`${el.offsetWidth} ${el.offsetHeight}`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Set up well before the card is on screen, so it is ready when you arrive.
  useEffect(() => {
    const [el, area, sheets] = [card.current, room.current, home.current];
    if (!near || plain || !size || !el || !area || !sheets) return;
    let gone = false;
    let stop = () => {};
    // A fresh canvas each time: one that was handed over can't be used again.
    const sheet = document.createElement("canvas");
    sheet.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    sheets.append(sheet);
    const mono = getComputedStyle(area).fontFamily;
    const display = getComputedStyle(document.querySelector("h2")!).fontFamily;
    // A stand-in font that is missing on this computer counts as a failure, and does no harm.
    void Promise.allSettled([document.fonts.load(`500 40px ${mono}`), document.fonts.load(`600 40px ${display}`)]).then(() => {
      if (gone) return;
      const shots = shoot({
        size: { w: el.offsetWidth, h: el.offsetHeight },
        dpr: Math.min(devicePixelRatio, 2),
        box: { x: area.offsetLeft, y: area.offsetTop, w: area.offsetWidth, h: area.offsetHeight },
        code: CODE,
        word: "One price",
        mono,
        display,
      });
      const hear = (n: FromBurst) => (n < 0 ? setFlat(true) : setSays(n));
      if (typeof sheet.transferControlToOffscreen === "function") {
        const worker = new Worker(new URL("./burstWorker.ts", import.meta.url), { type: "module" });
        const send = (m: ToBurst, move: Transferable[] = []) => worker.postMessage(m, move);
        worker.onmessage = (e: MessageEvent<FromBurst>) => hear(e.data);
        worker.onerror = () => setFlat(true);
        const canvas = sheet.transferControlToOffscreen();
        send({ canvas, shots }, [canvas, shots.code.data.buffer, shots.word.data.buffer]);
        turn.current = (on) => send({ on });
        stop = () => worker.terminate();
      } else {
        const burst = openBurst(sheet, shots);
        if (!burst) return setFlat(true);
        turn.current = runBurst(burst, hear);
        stop = () => {
          turn.current?.(false);
          burst.close();
        };
      }
      setSays(0);
      turn.current(wanted.current);
    });
    return () => {
      gone = true;
      stop();
      turn.current = null;
      sheet.remove();
    };
  }, [near, plain, size]);

  useEffect(() => {
    wanted.current = seen;
    turn.current?.(seen);
  }, [seen]);

  const text = plain ? "settle.blood" : SAYS[says][1];
  return (
    <div ref={card} className={`relative flex min-h-[340px] flex-1 flex-col overflow-hidden ${CORNER} p-6 sm:p-8`} style={{ background: BLOOD.black, color: BLOOD.text }}>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="blood-mark" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05 0.065" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div ref={home} className="absolute inset-0" aria-hidden />

      <div className="relative flex items-center justify-between" style={{ color: BLOOD.red }}>
        <BloodMark className="h-7 text-[28px] sm:h-8 sm:text-[32px]" rough="blood-mark" />
        <span className="grid justify-items-end font-mono text-[13px]" style={{ color: BLOOD.type }} aria-hidden>
          <AnimatePresence initial={false}>
            <motion.span key={text + says} className="col-start-1 row-start-1" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35, ease: EASE }}>
              {text}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
      <div ref={room} className="mt-6 flex min-h-0 flex-1 items-center font-mono sm:mt-7">
        <pre className={plain ? "text-[clamp(18px,2.4vw,40px)] font-medium leading-[1.4]" : "sr-only"}>
          <code>
            {CODE.map((line, n) => (
              <span key={n} className="block">
                {line.map(([color, code], k) => (
                  <span key={k} style={{ color }}>
                    {code}
                  </span>
                ))}
              </span>
            ))}
          </code>
        </pre>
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
