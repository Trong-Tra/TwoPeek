"use client";

import { Canvas } from "@react-three/fiber";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { buildScenario, formatPrice } from "@/lib/story/scenario";
import { CHAPTERS, RANGES, chapterAt, local, type ChapterId } from "@/lib/story/timeline";
import { FeedPill } from "@/components/feed/FeedPill";
import { Scene } from "./Scene";

const FIRST_SLOT = 312_448_000;
// Scroll length of the whole film, in viewport heights.
const FILM_VH = 1300;

type Copy = { kicker: string; title: ReactNode; body: ReactNode };

function copyFor(id: ChapterId, s: ReturnType<typeof buildScenario>): Copy {
  const matched = s.orders.filter((o) => o.matched).length;
  const n = s.orders.length;
  switch (id) {
    case "slot":
      return {
        kicker: "Slot",
        title: "Solana makes a slot every 400 ms.",
        body: "Each slot is one validator's chance to produce a block. That validator is the leader.",
      };
    case "leader":
      return {
        kicker: "Leader",
        title: "Four slots, one leader.",
        body: "A leader holds four slots in a row, then hands over. While it holds them, it sees every transaction sent its way and picks their order.",
      };
    case "batch":
      return {
        kicker: "Batch",
        title: (
          <>
            A TwoPeek batch spans <span className="text-leader-a-glow">two</span>{" "}
            <span className="text-leader-b-glow">leaders</span>.
          </>
        ),
        body: "The commit window is eight slots: four from leader A, four from leader B. A window that fits inside one leader's turn is not a valid batch.",
      };
    case "seal":
      return {
        kicker: "Seal",
        title: "Orders go in sealed.",
        body: "A trader sends only a hash of side, size, limit and a secret salt. The leader can include it in its block, but it cannot read it.",
      };
    case "view":
      return {
        kicker: "Half view",
        title: "Each leader sees only its half.",
        body: (
          <>
            Leader A saw <b className="text-leader-a-glow">{s.seenA}</b> of {n} sealed orders. Leader B saw{" "}
            <b className="text-leader-b-glow">{s.seenB}</b>. Neither saw the whole batch, and none of it was readable.
          </>
        ),
      };
    case "block":
      return {
        kicker: "Block",
        title: "The slots close into blocks.",
        body: "Eight slots, two leaders, eight blocks on chain. The batch is closed: nothing more can join it.",
      };
    case "reveal":
      return {
        kicker: "Reveal",
        title: "Then every order opens.",
        body: "After the window closes, each trader reveals with their salt. The hash must match, so nobody can change what they committed. Height is each order's limit price.",
      };
    case "settle":
      return {
        kicker: "Settle",
        title: (
          <>
            One price for the <span className="text-price">whole batch</span>.
          </>
        ),
        body: (
          <>
            Buys and sells meet at the price that matches the most volume:{" "}
            <b className="font-mono text-price">{formatPrice(s.price)}</b> USDC. {matched} orders fill at that one price; {n - matched}{" "}
            sat outside it and drop out. Arrival order inside the batch made no difference.
          </>
        ),
      };
    case "broadcast":
      return {
        kicker: "Broadcast",
        title: "Settled, then sent to the network.",
        body: "The result lands on chain and spreads like any other block. By then the next batch is already open.",
      };
  }
}

export function Story() {
  const scenario = useMemo(() => buildScenario(), []);
  const target = useRef(0);
  const reduced = useReducedMotion() ?? false;
  const [chapter, setChapter] = useState<ChapterId>("slot");
  const [slot, setSlot] = useState(FIRST_SLOT);
  const [playing, setPlaying] = useState(false);
  const playRef = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      target.current = p;
      setChapter(chapterAt(p));
      // The slot counter follows the film: 4 slots before the batch, 8 in it, 4 after.
      const s = local(p, "slot") * 4 + local(p, "seal") * 8 + local(p, "broadcast") * 4;
      setSlot(FIRST_SLOT + Math.floor(Math.min(15, s)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Play: scroll the film by itself (about 70 s end to end). Any user input stops it.
  const stop = useCallback(() => {
    playRef.current = false;
    setPlaying(false);
  }, []);
  const play = useCallback(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (window.scrollY >= max - 2) window.scrollTo({ top: 0 });
    playRef.current = true;
    setPlaying(true);
    let last = performance.now();
    let y = window.scrollY;
    const speed = max / 70;
    const step = (now: number) => {
      if (!playRef.current) return;
      y = Math.min(max, y + speed * Math.min(0.05, (now - last) / 1000));
      last = now;
      window.scrollTo(0, y);
      if (y >= max) return stop();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [stop]);
  useEffect(() => {
    if (!playing) return;
    const opts = { passive: true } as const;
    window.addEventListener("wheel", stop, opts);
    window.addEventListener("touchstart", stop, opts);
    window.addEventListener("keydown", stop);
    return () => {
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [playing, stop]);

  const active = CHAPTERS.findIndex((c) => c.id === chapter);

  return (
    <main className="relative">
      <div className="fixed inset-0" aria-hidden>
        <Canvas
          dpr={[1, 2]}
          gl={{ antialias: false, powerPreference: "high-performance" }}
          camera={{ fov: 38, near: 0.1, far: 200, position: [-15, 2.6, 12] }}
          fallback={<div className="grid h-full place-items-center text-muted">This film needs WebGL.</div>}
        >
          <Scene target={target} scenario={scenario} reduced={reduced} />
        </Canvas>
      </div>

      {/* Scrims keep the copy and the rail readable over the 3D. */}
      <div className="pointer-events-none fixed inset-y-0 left-0 z-[5] hidden w-[44vw] bg-gradient-to-r from-bg/85 via-bg/45 to-transparent sm:block" />
      <div className="pointer-events-none fixed inset-y-0 right-0 z-[5] hidden w-48 bg-gradient-to-l from-bg/70 to-transparent md:block" />

      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <a href="#top" className="flex items-center gap-2.5">
          <Image src="/logo/TwoPeek-logo-light.svg" alt="" width={18} height={25} priority />
          <span className="font-display text-lg font-semibold tracking-tight">TwoPeek</span>
        </a>
        <div className="flex items-center gap-3">
          <FeedPill />
          <button
            type="button"
            onClick={playing ? stop : play}
            className="rounded-full bg-text px-4 py-1.5 font-display text-sm font-semibold text-bg transition hover:bg-price active:scale-[0.97]"
          >
            {playing ? "Pause" : "Play the film"}
          </button>
        </div>
      </header>

      <nav aria-label="Chapters" className="fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 md:block">
        <ol className="flex flex-col gap-2.5">
          {CHAPTERS.map((c, i) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  stop();
                  const max = document.documentElement.scrollHeight - window.innerHeight;
                  const r = RANGES[c.id];
                  window.scrollTo({ top: (r.start + (r.end - r.start) * 0.35) * max, behavior: reduced ? "auto" : "smooth" });
                }}
                className="group flex items-center justify-end gap-3"
              >
                <span
                  className={`font-mono text-[10px] uppercase tracking-[0.18em] transition-colors ${i === active ? "text-text" : "text-muted/50 group-hover:text-muted"}`}
                >
                  {c.label}
                </span>
                <span
                  className={`h-px transition-all duration-500 ${i === active ? "w-8 bg-text" : i < active ? "w-4 bg-muted/60" : "w-4 bg-line"}`}
                />
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-right font-mono text-[10px] leading-relaxed text-muted/70">
          film slot {slot.toLocaleString("en-US")}
          <br />
          orders are simulated
        </p>
      </nav>

      <div id="top" className="relative z-10" style={{ height: `${FILM_VH}vh` }}>
        {CHAPTERS.map((c, i) => {
          const r = RANGES[c.id];
          const copy = copyFor(c.id, scenario);
          return (
            <section
              key={c.id}
              className="pointer-events-none absolute inset-x-0"
              style={{ top: `${r.start * (FILM_VH - 100)}vh`, height: `${(r.end - r.start) * (FILM_VH - 100) + 100}vh` }}
            >
              <div className="sticky top-0 flex h-screen items-end px-5 pb-10 sm:items-center sm:px-10 sm:pb-0 lg:px-16">
                <motion.div
                  className="max-w-[26rem] rounded-2xl bg-bg/55 p-5 backdrop-blur-md sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
                  animate={{ opacity: i === active ? 1 : 0, y: i === active ? 0 : reduced ? 0 : 18 }}
                  transition={{ duration: reduced ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
                    {String(i + 1).padStart(2, "0")} · {copy.kicker}
                  </p>
                  {i === 0 ? (
                    <h1 className="font-display text-4xl font-semibold leading-[1.02] tracking-tight text-balance sm:text-6xl">{copy.title}</h1>
                  ) : (
                    <h2 className="font-display text-3xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-5xl">{copy.title}</h2>
                  )}
                  <p className="mt-4 max-w-[34ch] text-[15px] leading-relaxed text-text/75 sm:text-base">{copy.body}</p>
                  {i === 0 && (
                    <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Scroll, or press Play</p>
                  )}
                  {c.id === "broadcast" && (
                    <button
                      type="button"
                      onClick={play}
                      className="pointer-events-auto mt-8 rounded-full border border-line px-4 py-2 font-display text-sm font-semibold text-text transition hover:border-text"
                    >
                      Play it again
                    </button>
                  )}
                </motion.div>
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
