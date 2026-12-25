"use client";

// Docs visuals, drawn from the same batch model the app uses.
import { batchById, turnOf, type Schedule } from "@/lib/batch";
import { detectLeaderSpan } from "@/lib/leaderSpan";
import { feedCluster, useFeed } from "@/components/feed/useFeed";

const A = "var(--leader-a-glow)";
const B = "var(--leader-b-glow)";

/**
 * Three leader turns of slots, with one batch marked: its commit slots
 * coloured by leader, its reveal slots dashed. Each slot is 400 ms.
 */
export function SlotStrip({ s, label }: { s: Schedule; label: string }) {
  const span = s.leaderSpan;
  const b = batchById(s, 2n); // handover at slot 2·span
  const start = BigInt(span); // show turns 1, 2, 3
  const slots = Array.from({ length: span * 3 }, (_, i) => start + BigInt(i));
  const first = turnOf(s, b.commitStart);
  return (
    <figure className="rounded-2xl border border-line bg-surface/50 p-5">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[15px] text-text">{label}</span>
        <span className="font-mono text-xs text-muted">
          {span} slots per leader · one turn {(span * 0.4).toFixed(1)} s
        </span>
      </figcaption>
      <div className="flex gap-1.5">
        {slots.map((x) => {
          const t = turnOf(s, x);
          const commit = x >= b.commitStart && x < b.commitEnd;
          const reveal = x >= b.commitEnd && x < b.revealEnd;
          const c = t === first ? A : B;
          const edge = x % BigInt(span) === 0n && x !== start;
          return (
            <div key={String(x)} className={`flex-1 ${edge ? "ml-2" : ""}`}>
              <div
                className="h-10 rounded-md"
                style={
                  commit
                    ? { background: c, opacity: 0.9 }
                    : reveal
                      ? { border: "1.5px dashed var(--price)", opacity: 0.8 }
                      : { background: "var(--line)" }
                }
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5 font-mono text-[11px] text-muted">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`flex-1 text-center ${i ? "ml-2" : ""}`}
            style={{ flexGrow: span }}
          >
            {["leader A", "leader B", "leader C"][i]}
          </span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <i className="size-2.5 rounded-sm" style={{ background: A }} />{" "}
          A&apos;s commit slots
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2.5 rounded-sm" style={{ background: B }} />{" "}
          B&apos;s commit slots
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2.5 rounded-sm border border-dashed border-price" />{" "}
          reveal
        </span>
      </div>
    </figure>
  );
}

/** The leader span read live from the slots this page is replaying. */
export function LiveSpan() {
  const feed = useFeed();
  const r = feed.recent;
  const span = r.length
    ? detectLeaderSpan(
        r[0].slot,
        r.map((x) => x.leader),
      )
    : null;
  return (
    <div className="flex items-center gap-5 rounded-2xl border border-leader-b-glow/30 bg-leader-b/10 px-5 py-4">
      <span className="font-display text-5xl font-semibold tabular-nums text-text">
        {span ?? "…"}
      </span>
      <span className="text-[15px] leading-snug text-text/80">
        slots per leader on {feedCluster()} right now
        <span className="block font-mono text-xs text-muted">
          read from the last {r.length || "–"} real slots&apos; leaders on this
          page
        </span>
      </span>
    </div>
  );
}
