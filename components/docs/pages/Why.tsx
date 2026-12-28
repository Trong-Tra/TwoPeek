// Background from our own research, in round numbers. TwoPeek itself hasn't
// been measured; nothing here is its result.
import { Section } from "../ui";

export function Why() {
  return (
    <>
      <Section id="measured" title="What we found">
        <p>
          Reading Solana’s ledger slot by slot, we counted sandwiches: a wallet buys just before you and sells right after, in the same slot.
        </p>
        <p>
          Counting only what beats chance, we still found <strong>well over a thousand</strong>, and more than half of them were packed into one bundle with
          their victim.
        </p>
      </Section>

      <Section id="fixes" title="What the fixes keep">
        <p>
          We then replayed over a thousand real sandwiches under <strong>five different ordering rules</strong>, against an attacker who adapts to each one.
        </p>
        <p>
          Some rules look strong until the attacker floods copies of the trade. Then even the best keep away only about <strong>a third</strong> of the losses.
          Batches that clear at one price held up best against copies.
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
      </Section>
    </>
  );
}
