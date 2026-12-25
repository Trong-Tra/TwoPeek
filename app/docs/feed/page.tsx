import type { Metadata } from "next";
import { DocPage, Ext, Facts, Note, Section } from "@/components/docs/Doc";

export const metadata: Metadata = {
  title: "TwoPeek docs · Where the data comes from",
};

export default function Feed() {
  return (
    <DocPage
      title="Where the data comes from"
      lead="Chain data flows one way, from Solana to your screen, and nothing on the way holds a key."
    >
      <Section id="sources" title="Three sources">
        <p>
          The site picks the best source it can reach and always labels which
          one is showing.
        </p>
        <Facts
          rows={[
            [
              "Live",
              "the Blood feed server follows mainnet and streams batch state (coming)",
            ],
            [
              "Replay",
              "the browser reads the last minutes of devnet slots and plays them back at 400 ms a slot (today)",
            ],
            [
              "Offline",
              "a bundled snapshot of real slots, if the chain can't be reached (coming)",
            ],
          ]}
        />
        <p>
          The SOL/USD price is read from Pyth&apos;s price account on devnet
          over the same RPC. Orders around it are simulated until the program
          ships.
        </p>
      </Section>

      <Section id="blood" title="The Blood server">
        <p>
          The feed server is written in{" "}
          <Ext href="https://blood-lang.org">Blood</Ext>, a new systems
          language, pinned at v0.0.22. It is pre-alpha; we chose it on purpose
          and report what we find upstream. The first step serves one health
          route, measured against the same server in Node:
        </p>
        <Facts
          rows={[
            ["Binary", "667 KB (Node: a 112 MB runtime)"],
            ["Start to listening", "1.4–4.6 ms (Node: 34–58 ms)"],
            ["Memory under load", "2.0 MB (Node: 76 MB)"],
            [
              "Requests per second",
              "42,289 (Node: 42,324; a tie, the load tool was the limit)",
            ],
          ]}
        />
        <Note>
          Measured Dec 25, 2026 on one Apple Silicon Mac with ab, 20,000
          requests, 32 at a time. Next: on Render, then with RPC and streaming.
        </Note>
      </Section>
    </DocPage>
  );
}
