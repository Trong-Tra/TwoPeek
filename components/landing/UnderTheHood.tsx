"use client";

// Live numbers from the feed this visitor is watching, and where they come
// from. The Blood feed server is not deployed yet; the panel says so.
import { feedCluster, useFeed, useFeedStats } from "@/components/feed/useFeed";

function Node({ name, note, dashed, tone }: { name: string; note: string; dashed?: boolean; tone?: string }) {
  return (
    <div className={`min-w-0 flex-1 rounded-xl border px-4 py-3 ${dashed ? "border-dashed border-line" : "border-line bg-surface/70"}`}>
      <p className="font-display text-base font-semibold" style={tone ? { color: tone } : undefined}>
        {name}
      </p>
      <p className="mt-1 text-sm leading-snug text-muted">{note}</p>
    </div>
  );
}

const Arrow = () => (
  <svg viewBox="0 0 40 12" className="h-3 w-10 shrink-0 rotate-90 text-muted sm:rotate-0" aria-hidden>
    <path d="M0 6h36M31 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth={1.2} />
  </svg>
);

export function UnderTheHood() {
  const feed = useFeed();
  const st = useFeedStats();
  const c = feedCluster();
  const judged = st.settled + st.rolled;
  const rows: [string, string][] = [
    ["real slots watched", st.slots.toLocaleString("en-US")],
    ["skipped by their leader", st.slots ? `${st.skipped} (${((st.skipped / st.slots) * 100).toFixed(1)}%)` : "–"],
    ["leaders seen", st.leaders.toLocaleString("en-US")],
    ["batches judged by the fork rule", judged ? `${st.settled} settle · ${st.rolled} would roll` : "waiting for a full window"],
    ["behind the chain", feed.behindMs === null ? "–" : `${Math.round(feed.behindMs / 1000)} s`],
  ];
  return (
    <section id="hood" className="px-5 py-32 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-[20ch] font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
          Running on real slots, while you read.
        </h2>
        <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-text/75">
          Since you opened this page it has been replaying real {c} slots. Every skipped slot is a slot its leader didn&apos;t put on
          chain, so the fork rule can judge real TwoPeek batch windows as they pass. Orders are still simulated: the program comes later.
        </p>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <dl className="divide-y divide-line rounded-2xl border border-line" aria-live="off">
            {rows.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-6 px-5 py-4">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="text-right font-mono text-base tabular-nums text-text">{v}</dd>
              </div>
            ))}
          </dl>

          <div>
            <p className="text-sm text-muted">Where the data comes from</p>
            <div className="mt-3 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              <Node name={`Solana ${c}`} note="public RPC: slots, leaders, block times" />
              <Arrow />
              <Node name="Feed server" note="Blood v0.0.22, mainnet over websocket. In progress." dashed tone="var(--leader-b-glow)" />
              <Arrow />
              <Node name="This page" note="today it reads RPC itself and replays it" />
            </div>
            <p className="mt-5 max-w-[52ch] text-sm leading-relaxed text-muted">
              The feed server is written in Blood, a new systems language, as a small native binary. It will follow mainnet live, work
              out batch state and stream it here. Until it&apos;s up, the page replays {c} on its own and labels it.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
