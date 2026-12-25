import type { Metadata } from "next";
import {
  Checklist,
  DocPage,
  Ext,
  Facts,
  Note,
  Quote,
  Section,
} from "@/components/docs/Doc";
import { LiveSpan, SlotStrip } from "@/components/docs/Visuals";

export const metadata: Metadata = {
  title: "TwoPeek docs · Ready for 2-slot leaders",
};

const PR =
  "https://github.com/solana-foundation/solana-improvement-documents/pull/498";

export default function LeaderSpan() {
  return (
    <DocPage
      title="Ready for 2-slot leaders"
      lead="Solana gives each leader 4 slots in a row today. A proposal would cut that to 2. TwoPeek treats the span as a value, so it can move with the chain."
    >
      <Section id="in-short" title="In short">
        <p>
          The 4-slot leader turn was chosen early in Solana&apos;s life.
          Validator hardware and software have grown up since, and{" "}
          <Ext href={PR}>SIMD-0497</Ext> proposes halving the turn to 2 slots:
          800 ms instead of 1.6 s.
        </p>
        <p>
          TwoPeek&apos;s batches are built around leader handovers, so the span
          matters to us. We have built for both from the start, and we watch the
          real schedule so we can switch as soon as consensus does.
        </p>
        <Quote>
          When Solana&apos;s leaders go to 2 slots, TwoPeek changes one number.
        </Quote>
        <LiveSpan />
      </Section>

      <Section id="simd-0497" title="SIMD-0497">
        <p>
          The proposal changes{" "}
          <code className="font-mono text-[15px] text-text">
            NUM_CONSECUTIVE_LEADER_SLOTS
          </code>{" "}
          from 4 to 2 behind one feature gate,{" "}
          <code className="font-mono text-[15px] text-text">
            reduce_consecutive_leader_slots
          </code>
          . Its reasons, in short:
        </p>
        <ul className="list-disc space-y-2 pl-6 marker:text-muted">
          <li>
            A skipped or censoring leader costs users 800 ms of dead time, not
            1.6 s.
          </li>
          <li>
            One leader gets a shorter run of consecutive blocks to reorder,
            delay or sandwich in.
          </li>
          <li>
            Twice as many leader draws per epoch, so the schedule tracks stake
            more closely.
          </li>
        </ul>
        <Facts
          rows={[
            ["Proposed", "Mar 18, 2026, as pull request #498"],
            ["Review", "a concept ACK from a core contributor, Apr 2026"],
            [
              "Today",
              "the pull request was closed as stale on Jun 28, 2026, unmerged; the gate is not active",
            ],
          ]}
        />
        <Note>
          We follow it and will update this page when it moves. Source:{" "}
          <Ext href={PR}>the pull request and its discussion</Ext>.
        </Note>
      </Section>

      <Section id="what-changes" title="What changes for TwoPeek">
        <p>
          The batch keeps its shape. Only how much of each leader&apos;s turn it
          covers changes.
        </p>
        <SlotStrip
          s={{ leaderSpan: 4, perLeader: 2, revealLen: 2 }}
          label="Today, 4-slot leaders: half of A's turn, half of B's"
        />
        <SlotStrip
          s={{ leaderSpan: 2, perLeader: 2, revealLen: 2 }}
          label="With 2-slot leaders: all of A's turn, all of B's"
        />
        <ul className="list-disc space-y-2 pl-6 marker:text-muted">
          <li>
            <strong>A batch every 800 ms</strong> instead of every 1.6 s: one
            opens at each handover, and handovers come twice as often.
          </li>
          <li>
            <strong>The same wait for you.</strong> A 2-2-2 batch still takes
            1.6 s to commit and 0.8 s to reveal.
          </li>
          <li>
            <strong>k runs from 1 to 2.</strong> 3-3-3 and 4-4-4 would span more
            than two leaders, so they fall away.
          </li>
          <li>
            <strong>The fork rule is unchanged.</strong> A batch still settles
            only if both leaders&apos; slots survive.
          </li>
        </ul>
        <p>
          The proposal&apos;s second reason is TwoPeek&apos;s reason too.
          Shorter turns shrink what one leader controls; TwoPeek makes sure no
          single leader holds a whole batch. The two add up.
        </p>
      </Section>

      <Section id="the-switch" title="The switch">
        <p>Where we stand, piece by piece:</p>
        <Checklist
          items={[
            {
              done: true,
              text: "Batch rules take the leader span as a value; nothing assumes 4.",
            },
            {
              done: true,
              text: "Tests run the batch shapes and the fork rule with 2-slot leaders.",
            },
            {
              done: true,
              text: "The span is read from the real leader schedule (above, live).",
            },
            {
              done: false,
              text: "The feed switches its batch schedule on its own when the span it reads changes.",
            },
            {
              done: false,
              text: "The on-chain program keeps the span in its config, so one update follows the gate.",
            },
          ]}
        />
        <Note>
          The last two land with the Blood feed server and the Anchor program.
          This list is updated as they do.
        </Note>
      </Section>
    </DocPage>
  );
}
