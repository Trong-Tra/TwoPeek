import { PriceFigure } from "../PriceFigure";
import { Section } from "../ui";

export function Price() {
  return (
    <>
      <Section id="rule" title="How the price is picked" aside={<PriceFigure />}>
        <p>Every filled order in a batch gets the same price. It’s picked from the orders’ own limits:</p>
        <ol className="list-decimal space-y-2 pl-5 marker:text-text">
          <li>
            Take the price where the <strong>most SOL trades</strong>.
          </li>
          <li>
            If prices tie, take the one with the <strong>smallest gap</strong> between buyers and sellers.
          </li>
          <li>
            If they still tie, more buyers means the <strong>highest</strong> of them, otherwise the lowest.
          </li>
        </ol>
        <p>Edit the orders beside this and watch the price and the fills move.</p>
      </Section>

      <Section id="fills" title="Who fills">
        <p>
          The smaller side fills in full. The larger side shares that amount in proportion to size, and any lot left over by rounding goes to the earliest
          orders to open. You never pay more than your limit or sell for less.
        </p>
        <p>
          A sandwich needs to buy below you and sell above you. With one price for the whole batch there is no below or above: buying and selling the same amount
          leaves the trader where they started.
        </p>
      </Section>

      <Section id="leftover" title="What doesn’t fill">
        <p>
          When one side is larger, part of it doesn’t match. For 40 slots after settling, anyone can send that part to the pair’s <strong>Orca pool</strong> in
          one swap.
        </p>
        <p>
          The swap stops at the strictest limit among those orders, after Orca’s fee. Every order in it gets the same Orca price, and none goes past its limit.
          If the pool is already past that limit, nothing is sent and the orders stay unfilled.
        </p>
        <p>The Orca step is tested against Orca’s real program but isn’t on devnet yet.</p>
      </Section>
    </>
  );
}
