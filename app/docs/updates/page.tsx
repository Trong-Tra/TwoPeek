import type { Metadata } from "next";
import { DocPage, Section } from "@/components/docs/Doc";

export const metadata: Metadata = { title: "TwoPeek docs · Updates" };

// Newest first. Add an entry when something ships.
const LOG: { date: string; items: string[] }[] = [
  {
    date: "Dec 25, 2026",
    items: [
      "Orca test markets: a script opens SOL, BTC and ETH pools on Orca at Pyth's price; the swap screen gets pair tabs and each pair's pool. Proven on a local copy of devnet; going on devnet next.",
      "The swap screen reads Orca's live SOL / devUSDC pool on devnet: where a batch's leftover will route.",
      "Docs open, with a page on 2-slot leaders (SIMD-0497).",
      "The leader span is read from the real schedule; batch rules are tested with 2-slot leaders.",
      "First Blood feed server step: one route, measured.",
      "The swap screen at /app: batch candles, sealing, order tracking.",
      "Landing page rebuilt in sections, with k-k-k batches and the fork rule.",
    ],
  },
  {
    date: "Dec 24, 2026",
    items: [
      "Rebuilt on Next.js.",
      "Batch model and clearing price, with tests.",
      "Real devnet slots replayed in the browser.",
    ],
  },
];

export default function Updates() {
  return (
    <DocPage title="Updates" lead="What changed, newest first.">
      <Section id="log" title="Log">
        <ol className="space-y-8">
          {LOG.map((e) => (
            <li
              key={e.date}
              className="grid gap-2 sm:grid-cols-[140px_1fr] sm:gap-6"
            >
              <time className="font-mono text-sm text-muted">{e.date}</time>
              <ul className="list-disc space-y-1.5 pl-5 marker:text-muted">
                {e.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Section>
    </DocPage>
  );
}
