import type { Metadata } from "next";
import { DocPage, Facts, Quote, Section } from "@/components/docs/Doc";

export const metadata: Metadata = {
  title: "TwoPeek docs · Batches, forks and one price",
};

export default function Model() {
  return (
    <DocPage
      title="Batches, forks and one price"
      lead="Three rules decide everything a batch does. They live in lib/batch.ts and lib/clearing.ts, with tests."
    >
      <Section id="shapes" title="Batch shapes">
        <p>
          A batch takes <strong>k</strong> slots from the leader whose turn is
          ending and k from the next one, then k slots to reveal. We call it
          k-k-k. Any k from 1 up to the leader span works.
        </p>
        <Facts
          rows={[
            ["1-1-1", "fastest: 0.8 s of commit, each leader holds 1 slot"],
            ["2-2-2", "the default: 1.6 s of commit"],
            ["3-3-3", "3 slots from each leader"],
            ["4-4-4", "A's whole turn and B's whole turn (span 4 only)"],
          ]}
        />
      </Section>

      <Section id="fork-rule" title="The fork rule">
        <p>
          A leader can drop the other leader&apos;s slots by building on an
          older block. Then the batch would only hold its own half. So at
          settle, the program counts which leader turns the surviving commit
          slots came from.
        </p>
        <Facts
          rows={[
            ["2 turns survive", "the batch settles"],
            [
              "1 turn or none",
              "the batch rolls into the next one; no bond is lost",
            ],
          ]}
        />
        <Quote>
          A batch only settles if both leaders&apos; slots made it on chain.
        </Quote>
      </Section>

      <Section id="one-price" title="One price">
        <p>
          Revealed orders clear at the single price that trades the most volume.
          Ties go to the smaller imbalance, then the market&apos;s pressure. The
          short side fills in full; the long side fills pro rata. Money is
          counted in base units, never floats.
        </p>
      </Section>
    </DocPage>
  );
}
