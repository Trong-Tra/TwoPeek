import { Code } from "../Copy";
import { PROGRAM_ID } from "../snippets";
import { Out, Section, Table } from "../ui";

const EXPLORER = `https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`;

export function Program() {
  return (
    <>
      <Section id="where" title="Where it is">
        <p>
          The on-chain program is written in Rust with Anchor. It is on devnet as{" "}
          <Out href={EXPLORER} className="break-all font-mono text-[15px]">
            {PROGRAM_ID}
          </Out>
          , with a market for each of SOL, BTC and ETH against test USDC, each tied to its own Orca pool.
        </p>
        <p>
          <strong>There is no admin key.</strong> Each market’s settings are fixed when it is made. Settling, the Orca step and claims are open to anyone, and a
          claim can only pay the order’s owner.
        </p>
        <p>The app doesn’t send orders to the program yet. The Orca step is tested but not on devnet until the next upgrade.</p>
      </Section>

      <Section
        id="instructions"
        title="Instructions"
        aside={
          <Table
            label="The program's instructions"
            head={["Instruction", "Who", "What it does"]}
            rows={[
              ["set_key", "You", "Names your trading key, which may seal and open your orders. Your wallet signs."],
              ["commit", "You or your key", "Seals an order’s hash into a batch and puts up the bond. Moves no tokens."],
              ["reveal", "You or your key", "Opens the order. Checks the hash and the fork rule, then takes what it can spend from your wallet, on your approval."],
              ["settle", "Anyone", "One price for the batch, or rolls it over. Splits forfeited bonds."],
              ["route_leftover", "Anyone", "Sends the unfilled orders Orca can serve to the pair’s Orca pool, each within its worst price; the rest are refunded."],
              ["claim", "Anyone", "Pays each order’s fill and refund to its owner’s wallet."],
              ["carry", "You or your key", "Moves a sealed order from a rolled batch to a later one."],
            ]}
          />
        }
      >
        <p>An order passes through the program in this order: commit while the batch is open, reveal once it closes, then settle, the Orca step if any, and claim.</p>
        <p>Your tokens stay in your own wallet until your order opens. You approve once, naming your trader record; when an order opens, the program takes exactly its amount and nothing more. A commit moves none of them, so nobody can tell from balances what you sealed.</p>
      </Section>

      <Section
        id="accounts"
        title="Accounts"
        aside={
          <Table
            label="The program's accounts"
            head={["Account", "Found from", "Holds"]}
            rows={[
              ["Market", "base, quote, Orca pool", "The pair’s schedule, bond and pool"],
              ["Trader", "owner", "Your trading key; the address your approvals name"],
              ["Batch", "market, batch id", "Opened orders, the price and the fills"],
              ["Commitment", "market, owner, hash", "One sealed order and its bond"],
            ]}
          />
        }
      >
        <p>Every account is a program address, found from the values beside it, so any client can find yours without asking a server.</p>
      </Section>

      <Section
        id="limits"
        title="Limits"
        aside={
          <Table
            label="The program's limits"
            head={["Limit", "Value"]}
            rows={[
              ["Orders in a batch", "32"],
              ["Bond per sealed order", "0.01 SOL"],
              ["Orca step open for", "40 slots after settling"],
              ["A batch expires after", "150 slots unsettled"],
              ["Settling a full batch", "about 44,000 compute units"],
            ]}
          />
        }
      >
        <p>
          A batch holds up to 32 orders, so settling one stays well inside a transaction’s compute budget. Orders that miss the batch price can go to Orca within
          40 slots of settling. If nobody settles a batch within 150 slots, everything in it goes back, bonds included.
        </p>
      </Section>

      <Section
        id="tests"
        title="How it is tested"
        aside={<Code name="Build and test the program" code={`cd program\n./build.sh   # the deployable build\n./test.sh    # every test, Orca included`} />}
      >
        <p>
          The clearing price runs from the same test cases as the site’s, so a receipt can’t disagree with the chain. The batch rules share theirs with the feed
          server too.
        </p>
        <p>
          The tests run the program with <strong>Orca’s real program</strong> on a copy of a devnet pool, and a full run on a local validator goes through a
          whole batch on real slots.
        </p>
      </Section>
    </>
  );
}
