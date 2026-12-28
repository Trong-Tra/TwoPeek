import { Section, Table } from "../ui";

export function Hash() {
  return (
    <>
      <Section
        id="until"
        title="Hidden until the batch closes"
        aside={
          <Table
            label="A hash next to a zero-knowledge proof"
            head={["", "Salted hash", "Zero-knowledge proof"]}
            rows={[
              ["Hides the order while the batch is open", "Yes", "Yes"],
              ["Order public after the batch closes", "Yes, it has to be", "Yes, for one shared price"],
              ["Cost on chain", "One SHA-256, built into Solana", "A proof check in every order"],
              ["Work in your browser", "Under a millisecond", "Building a proof"],
              ["New code to trust", "None", "A circuit and its verifier"],
            ]}
          />
        }
      >
        <p>Sealed orders don’t use zero-knowledge proofs. We looked at them and chose a salted hash on purpose.</p>
        <p>
          Each order only needs to stay hidden <strong>until the batch closes</strong>. After that, every order is opened, because one shared price is worked
          out from the real sizes and limits, in public, on chain. A proof would keep secret something that is published a moment later.
        </p>
      </Section>

      <Section id="cost" title="What a proof would add">
        <p>
          The hash already covers that window. Without the 32-byte salt nobody can guess the order behind it. It costs one SHA-256 on chain, and there is no
          circuit or verifier to get wrong.
        </p>
        <p>A proof would add work in your browser, a check in every order, and new code that has to be trusted, to hide what is about to be public anyway.</p>
      </Section>

      <Section id="leaders" title="Where the protection comes from">
        <p>
          The protection from leaders comes from the batch, not from cryptography. The batch is split across two leaders, it has one price, and the fork rule
          rolls it over if one leader is left alone with it. A proof wouldn’t change who orders the transactions.
        </p>
        <p>The bond does the rest. An order that never opens loses it, so sealing orders you won’t stand behind costs money.</p>
      </Section>
    </>
  );
}
