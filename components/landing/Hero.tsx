"use client";

import { Canvas } from "@react-three/fiber";
import { useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { DEFAULT_SCHEDULE as S, phaseAt, targetBatch } from "@/lib/batch";
import { shortAddress } from "@/lib/feed/window";
import { feedCluster, useFeed } from "@/components/feed/useFeed";
import { HeroChain } from "./HeroChain";

function Readout() {
  const feed = useFeed();
  const cur = feed.current;
  if (!cur) {
    return <p className="font-mono text-xs text-muted">{feed.mode === "error" ? "Chain unreachable right now." : `Connecting to ${feedCluster()}…`}</p>;
  }
  const b = targetBatch(S, cur.slot);
  const open = phaseAt(b, cur.slot) === "commit";
  const left = Number((open ? b.commitEnd : b.commitStart) - cur.slot);
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 font-mono text-xs tabular-nums">
      <dt className="text-muted">slot</dt>
      <dd className="text-text">
        {cur.slot.toLocaleString("en-US")}
        {cur.skipped && <span className="text-muted"> · skipped by its leader</span>}
      </dd>
      <dt className="text-muted">leader</dt>
      <dd className="text-text">{shortAddress(cur.leader)}</dd>
      <dt className="text-muted">batch</dt>
      <dd className="text-text">
        #{b.id.toLocaleString("en-US")} · {open ? `taking orders, seals in ${left} slot${left === 1 ? "" : "s"}` : `opens in ${left} slot${left === 1 ? "" : "s"}`}
      </dd>
    </dl>
  );
}

export function Hero() {
  const reduced = useReducedMotion() ?? false;
  const feed = useFeed();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  return (
    <section ref={ref} className="relative h-[100svh] min-h-[640px] overflow-hidden">
      {/* A pool of light where new blocks arrive. */}
      <div aria-hidden className="pointer-events-none absolute right-[4vw] top-[30%] h-[55vh] w-[45vw] rounded-full bg-[radial-gradient(closest-side,rgba(79,141,255,0.16),rgba(31,209,189,0.06)_55%,transparent)]" />
      <div className="absolute inset-0" aria-hidden>
        <Canvas
          frameloop={inView ? "always" : "never"}
          dpr={[1, 2]}
          gl={{ antialias: false, powerPreference: "high-performance" }}
          camera={{ fov: 36, near: 0.1, far: 120, position: [2.6, 2.4, 9.5] }}
          fallback={null}
        >
          <HeroChain slots={feed.recent} reduced={reduced} />
        </Canvas>
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[50vw] bg-gradient-to-r from-bg/90 via-bg/60 to-transparent md:block" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg/70 to-transparent" />

      <div className="relative z-10 flex h-full flex-col justify-start px-5 pt-28 sm:px-10 md:justify-center md:pt-0 lg:px-16">
        <h1 className="max-w-[13ch] font-display text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.03em] text-balance sm:text-6xl lg:text-7xl">
          Two leaders. One sealed batch. One price.
        </h1>
        <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-text/75 sm:text-lg">
          TwoPeek is a sealed batch auction on Solana. Each batch takes orders across{" "}
          <span className="text-leader-a-glow">two</span> <span className="text-leader-b-glow">leaders</span> in a row, so no single
          leader sees it whole, and every order in it fills at the same price.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a
            href="/app"
            className="rounded-full bg-text px-5 py-2.5 font-display text-sm font-semibold text-bg transition hover:bg-price active:scale-[0.97]"
          >
            Open the app
          </a>
          <a href="#problem" className="rounded-full border border-line px-5 py-2.5 font-display text-sm font-semibold text-text transition hover:border-muted">
            See how it works
          </a>
        </div>
        <div className="mt-10 hidden md:block">
          <Readout />
          <p className="mt-4 max-w-[46ch] text-xs leading-relaxed text-muted">
            The blocks are real {feedCluster()} slots, replayed a minute behind the chain. Bars under them are TwoPeek batch windows: two
            slots from each leader, then two of reveal.
          </p>
        </div>
      </div>
      <div className="absolute inset-x-5 bottom-6 z-10 md:hidden">
        <Readout />
      </div>
    </section>
  );
}
