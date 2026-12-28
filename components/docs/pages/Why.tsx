// Background only: these are the research's numbers about Solana and about
// other ordering rules. TwoPeek itself hasn't been measured; say so.
import { Out, Section, Source, Table } from "../ui";

const REPO = "https://github.com/TanVi3001/SolanaMEV";
const CITE = "Le & Tran, Slot by Slot (SolMEV)";

export function Why() {
  return (
    <>
      <Section
        id="measured"
        title="Sandwiches, measured"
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
            <Source>{CITE}, epochs 741 to 1084. Only single-wallet, same-slot sandwiches on one pool count, so these are lower bounds.</Source>
          </div>
        }
      >
        <p>
          TwoPeek grew out of research by <strong>Tan-Vi Le</strong>, who works on TwoPeek, and Tuan-Dung Tran. They read Solana’s ledger slot by slot and
          counted sandwiches: a wallet buys just before you, then sells right after, inside the same slot.
        </p>
        <p>
          They only count what beats chance. Every count is checked against the same pools with wallets and transaction order shuffled, and has to come out
          more than five times higher. In the first 2,000 samples it did: <strong>1,364 sandwiches</strong>, more than half of them in a single Jito bundle with
          their victim.
        </p>
        <p>In later, much busier epochs the counts didn’t clear that bar, so the paper doesn’t count them. We don’t either.</p>
      </Section>

      <Section
        id="fixes"
        title="What the fixes kept"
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
            <Source>
              {CITE}: 1,265 real SOL sandwiches replayed with each victim’s own slippage limit; 173 SOL lost under the order they really had. None of these
              batches were sealed.
            </Source>
          </div>
        }
      >
        <p>
          The research then took 1,265 real sandwiches and replayed them under other ways of ordering a slot, against an attacker who adapts to each rule.
        </p>
        <p>
          Random order and several proposers look strong, until the attacker sends many copies of the trade. Then both keep away only about{" "}
          <strong>a third</strong> of the losses.
        </p>
        <p>
          Batches that clear at one price held up best against copies. A 400 ms batch kept <strong>38.7%</strong> of losses away either way. They have a cost:
          more ordinary swaps miss their limit and fail, up from 2.1% to between 6.6% and 9.9%.
        </p>
      </Section>

      <Section id="proof" title="One price, proven">
        <p>
          The paper also proves why batches work: <strong>when every trade in a batch clears at one price, a sandwich inside that batch makes nothing</strong>{" "}
          before fees. Buying and selling the same amount at the same price leaves you where you started.
        </p>
        <p>TwoPeek fills every order in a batch at one price, so this holds for each of its batches.</p>
      </Section>

      <Section id="gap" title="The gap we work on">
        <p>
          What batches don’t stop is trading <strong>in the batch before</strong>. That is why short batches kept so little away: an attacker who sees your order
          coming can trade ahead of it in an earlier batch.
        </p>
        <p>TwoPeek is built around that gap:</p>
        <ul className="list-disc space-y-2 pl-5 marker:text-text">
          <li>
            <strong>Sealed until the batch closes.</strong> Nobody can read your order until no more orders can join, so there is nothing to trade ahead of.
          </li>
          <li>
            <strong>Split across two leaders.</strong> No single leader holds a whole batch, and if one would, the batch rolls over.
          </li>
          <li>
            <strong>A bond on every sealed order.</strong> Copies cost money, and copies are what wore the other rules down.
          </li>
        </ul>
        <p>
          These are design reasons, not results. TwoPeek isn’t running real trades yet, so it hasn’t been measured this way. The numbers on this page are about
          Solana and about other rules.
        </p>
      </Section>

      <Section id="paper" title="The paper">
        <p>
          <strong>Slot by Slot: Empirical and Causal Measurement of MEV on Solana Across BAM, 200 ms Slots, and Alpenglow, With Counterfactual Replay of
          Mitigations.</strong>{" "}
          Tan-Vi Le and Tuan-Dung Tran, University of Information Technology, Vietnam National University Ho Chi Minh City.
        </p>
        <p>
          Its code, sample lists and data are public and run on an ordinary computer: <Out href={REPO}>github.com/TanVi3001/SolanaMEV</Out>.
        </p>
      </Section>
    </>
  );
}
