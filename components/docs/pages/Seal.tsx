import { Code } from "../Copy";
import { HASH_CODE } from "../snippets";
import { Section, Table } from "../ui";

export function Seal() {
  return (
    <>
      <Section id="seal" title="Seal it" aside={<Code name="Seal an order in the browser" code={HASH_CODE} />}>
        <p>
          An order is a <strong>side</strong>, a <strong>size</strong> and a <strong>worst price</strong>: the most you’ll pay per SOL, or the least you’ll take. The app sets it from Orca’s all-in price and your tolerance.
        </p>
        <p>
          Your browser adds a random salt and hashes it with your wallet, the market and the order. Only the hash goes to the chain, so leaders can count the
          orders in an open batch but can’t read them.
        </p>
        <p>Your wallet is in the hash, so nobody can copy your hash and open it as theirs. Keep the salt: without it nobody can open your order, including you.</p>
      </Section>

      <Section
        id="open"
        title="Open it"
        aside={
          <Table
            label="What is public at each stage"
            head={["Stage", "Public", "Still hidden"]}
            rows={[
              ["Commit", "Your hash, your bond and the batch you chose", "Side, size and limit"],
              ["Reveal", "Your order and salt, once you open them", "Orders that haven’t opened yet"],
              ["Settled", "The price and every fill", "Orders that never opened"],
            ]}
          />
        }
      >
        <p>When the batch closes, no more orders can join. Now each order is opened by publishing it with its salt.</p>
        <p>The two have to match the hash from before. That’s why nobody can change an order after seeing the others.</p>
        <p>Opening also locks what the order can spend: the most it could pay for a buy, the SOL it offers for a sell.</p>
      </Section>

      <Section id="bond" title="The bond">
        <p>
          A sealed order puts up a <strong>bond</strong> of 0.01 SOL. You get it back when your order opens.
        </p>
        <p>
          An order that never opens <strong>doesn’t fill and loses its bond</strong>. Otherwise people could seal many orders and open only the ones that turned
          out well. Lost bonds are shared evenly by the orders that did open; what doesn’t divide evenly goes to whoever settles the batch.
        </p>
      </Section>
    </>
  );
}
