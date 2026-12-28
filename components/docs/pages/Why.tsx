// Background only: our research's numbers about Solana and about other
// ordering rules. TwoPeek itself hasn't been measured; say so.
import { Out, Section, Source, Table } from "../ui";

const REPO = "https://github.com/TanVi3001/SolanaMEV";
const SOURCE = "Our research, SolMEV";

export function Why() {
  return (
    <>
      <Section
        id="measured"
        title="What we found"
        aside={
          <div>
            <Table
              label="Sandwiches found on Solana"
              head={["", "Count"]}
              rows={[
                ["Stretches of 64 slots sampled", "12,546"],
                ["Same-slot sandwiches in the first 2,000", "1,364"],
                ["Of those, attacker and victim in one Jito bundle", "57.3%"],
                ["Same check on far-apart look-alikes", "0 of 383"],
              ]}
            />
            <Source>{SOURCE}, epochs 741 to 1084. Lower bounds: only one-wallet, same-slot sandwiches on one pool count.</Source>
          </div>
        }
      >
        <p>
          Reading Solana’s ledger slot by slot, we counted sandwiches: a wallet buys just before you and sells right after, in the same slot.
        </p>
        <p>
          We only counted what beats chance. In the first 2,000 samples that left <strong>1,364 sandwiches</strong>, more than half of them packed into one Jito
          bundle with their victim.
        </p>
      </Section>

      <Section
        id="fixes"
        title="What the fixes keep"
        aside={
          <div>
            <Table
              label="Victim losses kept away, by ordering rule"
              head={["Ordering rule", "Losses kept away", "Against spam copies"]}
              rows={[
                ["Random order within a slot", "82.7%", "32.0%"],
                ["Eight proposers at once", "88.5%", "31.3%"],
                ["One-price batches, 50 ms", "17.9%", "17.4%"],
                ["One-price batches, 200 ms", "26.1%", "25.6%"],
                ["One-price batches, 400 ms", "38.7%", "38.7%"],
              ]}
            />
            <Source>{SOURCE}: 1,265 real SOL sandwiches replayed with each victim’s own slippage limit. None of these batches were sealed.</Source>
          </div>
        }
      >
        <p>Then we replayed 1,265 real sandwiches under other ways of ordering a slot, against an attacker who adapts.</p>
        <p>
          Random order and several proposers look strong until the attacker floods copies of the trade. Then each keeps away only about{" "}
          <strong>a third</strong> of the losses. One-price batches held up best against copies.
        </p>
      </Section>

      <Section id="proof" title="Why one price works">
        <p>
          <strong>When every trade in a batch clears at one price, a sandwich inside it makes nothing</strong> before fees: buying and selling the same amount at
          the same price leaves you where you started. TwoPeek fills every order in a batch at one price.
        </p>
      </Section>

      <Section id="gap" title="The gap we work on">
        <p>
          What a batch alone doesn’t stop is trading <strong>in the batch before</strong>: whoever sees your order coming can get in ahead of it. That gap became
          the foundation of TwoPeek:
        </p>
        <ul className="list-disc space-y-2 pl-5 marker:text-text">
          <li>
            <strong>Sealed until the batch closes,</strong> so there is nothing to trade ahead of.
          </li>
          <li>
            <strong>Split across two leaders,</strong> so no single leader holds a whole batch.
          </li>
          <li>
            <strong>A bond on every sealed order,</strong> so flooding copies costs money.
          </li>
        </ul>
        <p>
          These are design reasons, not results: TwoPeek isn’t running real trades yet, so it hasn’t been measured. The research, code and data are public:{" "}
          <Out href={REPO}>github.com/TanVi3001/SolanaMEV</Out>.
        </p>
      </Section>
    </>
  );
}
