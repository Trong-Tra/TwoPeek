import type { Metadata } from "next";
import { DocPage, Note, Quote, Section } from "@/components/docs/Doc";
import { SlotStrip } from "@/components/docs/Visuals";
import { DEFAULT_SCHEDULE } from "@/lib/batch";

export const metadata: Metadata = { title: "TwoPeek docs · How TwoPeek works" };

export default function Basics() {
  return (
    <DocPage
      title="How TwoPeek works"
      lead="TwoPeek is a sealed batch auction on Solana. Orders go in sealed, open only after the batch closes, and all fill at one price."
    >
      <Section id="in-short" title="In short">
        <p>
          On Solana, one leader produces blocks for a few slots in a row. While
          it does, it sees every order that reaches it, and it decides their
          order. That is enough to sandwich a trade.
        </p>
        <p>
          TwoPeek takes orders across <strong>two leaders in a row</strong>.
          Orders arrive as hashes, so neither leader can read them. When the
          window closes, they are opened, and every order in the batch fills at
          the same clearing price.
        </p>
        <Quote>
          No single leader sees a whole batch, and nobody can trade ahead inside
          it.
        </Quote>
      </Section>

      <Section id="anatomy" title="Anatomy of a batch">
        <p>
          Each batch runs the same three steps, and a new one opens at every
          leader handover.
        </p>
        <SlotStrip
          s={DEFAULT_SCHEDULE}
          label="One batch today: 2 slots from A, 2 from B, then 2 to reveal"
        />
        <ol className="list-decimal space-y-2 pl-6 marker:text-muted">
          <li>
            <strong>Seal.</strong> You send a hash of your order (side, size,
            limit, a secret salt) with a small bond.
          </li>
          <li>
            <strong>Reveal.</strong> After the commit window closes, you show
            the order behind the hash, and the bond comes back.
          </li>
          <li>
            <strong>Settle.</strong> All revealed orders clear at one price.
            Fills are pulled, not pushed.
          </li>
        </ol>
      </Section>

      <Section id="real-or-simulated" title="Real or simulated">
        <p>
          The slots, leaders, skipped slots and batch windows on the site are
          real chain data. The orders and their prices are simulated until the
          on-chain program ships. Every screen says which is which.
        </p>
        <Note>The program will run on devnet first.</Note>
      </Section>
    </DocPage>
  );
}
