import { DEFAULT_SCHEDULE as S } from "@/lib/batch";
import { SLOT_MS, secs } from "@/lib/questions";
import { Out, Section, Source, Table } from "../ui";

const SIMD_0497 = "https://github.com/solana-foundation/solana-improvement-documents/pull/498";
const SIMD_0525 = "https://solana.com/upgrades/reduced-slot-times";

export function Timing() {
  return (
    <>
      <Section
        id="handover"
        title="A batch on a handover"
        aside={
          <Table
            label="Schedule settings"
            head={["Setting", "Default", "What it sets"]}
            rows={[
              ["leaderSpan", String(S.leaderSpan), "Slots in a row that one leader builds"],
              ["perLeader", String(S.perLeader), `Slots the batch takes from each leader, 1 to ${S.leaderSpan}`],
              ["revealLen", String(S.revealLen), "Slots for opening orders after the batch closes"],
            ]}
          />
        }
      >
        <p>
          Solana gives each leader four slots in a row. A batch sits on a <strong>handover</strong>: it takes the last slots of one leader and the first slots
          of the next.
        </p>
        <p>With the default schedule that’s two slots from each, then two slots to open orders.</p>
      </Section>

      <Section
        id="times"
        title="How long it takes"
        aside={
          <div>
            <Table
              label="Times for each batch size"
              head={["Slots from each leader", "Orders close", "Batch settles"]}
              rows={[1, 2, 3, 4].map((k) => [k === S.perLeader ? `${k}, the default` : String(k), secs(2 * k), secs(3 * k)])}
            />
            <Source>
              Counted from the batch’s first slot at {SLOT_MS} ms a slot, with as many slots to open orders as each leader gives. Real slots vary.
            </Source>
          </div>
        }
      >
        <p>
          Solana’s slots are {SLOT_MS} ms since <Out href={SIMD_0525}>SIMD-0525</Out> finished in October 2026. Turns stayed at four slots, so a turn now lasts
          0.8 s.
        </p>
        <p>
          With the default schedule, orders close <strong>{secs(2 * S.perLeader)}</strong> after the batch opens, and the batch can settle after{" "}
          <strong>{secs(3 * S.perLeader)}</strong>. That wait is the price of splitting a batch across two leaders.
        </p>
      </Section>

      <Section
        id="two-slot"
        title="Ready for 2-slot leaders"
        aside={
          <Table
            label="Batches with 4-slot and 2-slot leaders"
            head={["", "4-slot leaders, today", "2-slot leaders"]}
            rows={[
              ["A new batch", `every ${secs(4)}`, `every ${secs(2)}`],
              ["Slots from each leader", "1 to 4", "1 or 2"],
              ["Default batch", "half of each turn", "all of each turn"],
              ["Orders close, 2-2-2", secs(4), secs(4)],
              ["Fork rule", "both leaders must survive", "unchanged"],
            ]}
          />
        }
      >
        <p>
          Solana may cut each leader’s turn from four slots to two. The proposal is <Out href={SIMD_0497}>SIMD-0497</Out>, behind one feature gate. Shorter
          turns mean less time for one leader to reorder or delay orders.
        </p>
        <p>
          TwoPeek is built for both. The leader span is a setting, not a fixed number, and the site already reads it from the real leader schedule.{" "}
          <strong>When the chain moves to two slots, TwoPeek changes one value.</strong>
        </p>
        <p>
          Where it stands: proposed in March 2026 and given a concept ACK in April. The pull request was closed as stale in June 2026 without merging, so the
          gate is not active. We follow it and will update this page when it moves.
        </p>
      </Section>
    </>
  );
}
