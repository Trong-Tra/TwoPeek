"use client";

import { shortAddress } from "@/lib/feed/window";
import { feedCluster, useFeed } from "./useFeed";

function behind(ms: number | null) {
  const c = feedCluster();
  if (ms === null) return `${c} replay`;
  const s = Math.round(ms / 1000);
  return s < 90 ? `${c} replay · ${s}s behind` : `${c} replay · ${Math.round(s / 60)} min behind`;
}

/** Real slots, replayed: a tiny strip coloured by leader turn, skips hollow. */
export function FeedPill() {
  const feed = useFeed();
  const cur = feed.current;
  const label =
    feed.mode === "error" && !cur ? "chain unreachable" : feed.mode === "loading" || !cur ? `connecting to ${feedCluster()}…` : behind(feed.behindMs);
  return (
    <div
      className="flex items-center gap-2.5 rounded-full border border-line bg-bg/60 px-3 py-1 font-mono text-[11px] text-muted backdrop-blur"
      title={cur ? `Real ${feedCluster()} slot ${cur.slot}, leader ${cur.leader}${cur.skipped ? " (skipped)" : ""}` : undefined}
      aria-live="off"
    >
      <span className="flex items-center gap-[3px]" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => {
          const s = feed.recent[feed.recent.length - 12 + i];
          if (!s) return <span key={i} className="size-[7px] rounded-[2px] border border-line" />;
          const a = (s.slot / 4n) % 2n === 0n;
          const color = a ? "var(--leader-a-glow)" : "var(--leader-b-glow)";
          return (
            <span
              key={String(s.slot)}
              className="size-[7px] rounded-[2px]"
              style={s.skipped ? { border: `1px solid ${color}`, opacity: 0.7 } : { background: color, opacity: i === 11 ? 1 : 0.35 + i * 0.05 }}
            />
          );
        })}
      </span>
      <span className="hidden whitespace-nowrap sm:inline">
        {label}
        {cur && (
          <>
            {" · "}
            <span className="tabular-nums text-text/80">slot {cur.slot.toLocaleString("en-US")}</span>
            <span className="hidden lg:inline"> · {shortAddress(cur.leader)}</span>
          </>
        )}
      </span>
    </div>
  );
}
