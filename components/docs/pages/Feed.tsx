import { Code } from "../Copy";
import { EVENT_CODE } from "../snippets";
import { Out, Section, Table } from "../ui";

export function Feed() {
  return (
    <>
      <Section id="what" title="What it does">
        <p>
          The feed server follows Solana’s slots as they are made, looks up each slot’s leader, and works out which batch every slot belongs to, which phase
          it is in, and whether a batch that just ended settles or rolls.
        </p>
        <p>
          It streams that to the site over one connection, so the pages don’t each ask Solana. It only reads: <strong>it holds no keys and signs nothing</strong>.
        </p>
        <p>It isn’t hosted yet. Until it is, the site plays back recent real slots it fetches itself.</p>
      </Section>

      <Section id="events" title="One event per slot" aside={<Code name="GET /feed" code={EVENT_CODE} />}>
        <p>
          <strong>/feed</strong> sends one event per slot. <strong>/health</strong> answers “ok”.
        </p>
        <p>
          Each event names the slot’s leader, the batch now taking orders and its two leaders, and any batch that just ended with how many leader turns it
          kept. The batch rules are the same ones the site and the program use, checked against the same test cases.
        </p>
      </Section>

      <Section
        id="blood"
        title="Why Blood"
        aside={
          <Table
            label="The feed server measured"
            head={["", "Measured"]}
            rows={[
              ["Binary", "1.9 MB"],
              ["Memory, following mainnet", "about 12 MB"],
              ["8 minutes on mainnet", "2,205 slots, no reconnects"],
            ]}
          />
        }
      >
        <p>
          The server is written in <Out href="https://blood-lang.org">Blood</Out>, a new systems language. We chose it on purpose and report what we find to
          its authors.
        </p>
        <p>It builds to one small binary that holds a secure connection to Solana, so it runs on a free server.</p>
      </Section>
    </>
  );
}
