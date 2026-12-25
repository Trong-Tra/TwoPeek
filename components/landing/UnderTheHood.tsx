"use client";

// Live numbers from the feed this visitor is watching, and where they come
// from. The Blood feed server is not deployed yet; the panel says so.
import { feedCluster, useFeed, useFeedStats } from "@/components/feed/useFeed";

export function UnderTheHood() {
  const feed = useFeed();
  const st = useFeedStats();
  const c = feedCluster();
  const judged = st.settled + st.rolled;
  const rows: [string, string][] = [
    ["real slots watched", st.slots.toLocaleString("en-US")],
    [
      "skipped by their leader",
      st.slots
        ? `${st.skipped} (${((st.skipped / st.slots) * 100).toFixed(1)}%)`
        : "–",
    ],
    ["leaders seen", st.leaders.toLocaleString("en-US")],
    [
      "batches judged by the fork rule",
      judged
        ? `${st.settled} settle · ${st.rolled} would roll`
        : "waiting for a full window",
    ],
    [
      "behind the chain",
      feed.behindMs === null ? "–" : `${Math.round(feed.behindMs / 1000)} s`,
    ],
  ];
  return (
    <section id="hood" className="px-5 py-32 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-[20ch] font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
          Running on real slots, while you read.
        </h2>
        <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-text/75">
          Since you opened this page it has been replaying real {c} slots. Every
          skipped slot is a slot its leader didn&apos;t put on chain, so the
          fork rule can judge real TwoPeek batch windows as they pass. Orders
          are still simulated: the program comes later.
        </p>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <dl
            className="divide-y divide-line rounded-2xl border border-line"
            aria-live="off"
          >
            {rows.map(([k, v]) => (
              <div
                key={k}
                className="flex items-baseline justify-between gap-6 px-5 py-4"
              >
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="text-right font-mono text-base tabular-nums text-text">
                  {v}
                </dd>
              </div>
            ))}
          </dl>

          <div className="lg:pt-2">
            <p className="max-w-[46ch] text-[15px] leading-relaxed text-text/75">
              These numbers come from this browser alone: it asks public {c} RPC
              for recent slots and plays them back. Next, a small feed server
              written in Blood will follow mainnet live and stream the same
              thing to every visitor.
            </p>
            <a
              href="#stack"
              className="mt-5 inline-flex items-center gap-2 text-sm text-leader-b-glow hover:underline"
            >
              How it&apos;s built
              <span aria-hidden>↓</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
