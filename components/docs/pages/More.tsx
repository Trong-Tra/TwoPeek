import { QUESTIONS, questionId } from "@/lib/questions";
import { UPDATES } from "@/lib/updates";
import { Pill } from "../../landing/Pill";
import { Table } from "../ui";

export function Questions() {
  return (
    <div className="grid gap-x-10 gap-y-10 border-t border-line pt-12 md:grid-cols-2">
      {QUESTIONS.map(([t, d]) => (
        <div key={t} id={questionId(t)} className="max-w-[60ch] scroll-mt-28">
          <h2 className="text-2xl font-medium tracking-[-0.025em] text-balance text-text">{t}</h2>
          <p className="mt-2 text-[17px] leading-[1.55] text-pretty text-muted">{d}</p>
        </div>
      ))}
    </div>
  );
}

export function Status() {
  return (
    <div className="border-t border-line pt-12">
      <Table
        label="What works today"
        head={["Part", "State"]}
        rows={[
          ["Batch rules and clearing price", "Built and tested"],
          ["Site and swap screen", "Built; trades on devnet"],
          ["On-chain program", "On devnet, with a market per pair, the Orca step included"],
          ["Feed server", "Built and tested; not hosted yet"],
          ["Sending orders from the app", "On devnet, with free test tokens"],
          ["Wallets", "Any Wallet Standard wallet, on devnet"],
        ]}
      />
      <p className="mt-8 max-w-[62ch] text-[17px] leading-[1.55] text-pretty text-muted">
        On devnet you can connect a wallet, take free test tokens, approve once and seal real orders: they fill in a batch or through our Orca test pools. Other people’s orders in the batch panel are still simulated. Mainnet shows real prices with simulated orders.
      </p>
      <div className="mt-6">
        <Pill href="/app">Open the app</Pill>
      </div>
    </div>
  );
}

export function Updates() {
  return (
    <ol className="border-t border-line">
      {UPDATES.map((u) => (
        <li key={u.date} className="grid gap-3 border-b border-line py-10 sm:grid-cols-[10rem_1fr] sm:gap-8">
          <time className="text-xl font-medium tracking-[-0.02em] text-text">{u.date}</time>
          <ul className="max-w-[66ch] list-disc space-y-2 pl-5 text-[17px] leading-[1.55] text-muted marker:text-text">
            {u.items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
