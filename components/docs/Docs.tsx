import type { ReactNode } from "react";
import { DEFAULT_SCHEDULE as S } from "@/lib/batch";
import { QUESTIONS, secs } from "@/lib/questions";
import { UPDATES } from "@/lib/updates";
import { Pill } from "../landing/Pill";
import { Rise, Words } from "../landing/Reveal";
import { ScrollMeter } from "../landing/ScrollMeter";
import { SmoothScroll } from "../landing/SmoothScroll";
import { GUTTER, H2, NUMBER } from "../landing/type";
import { BatchFigure } from "./BatchFigure";
import { Contents } from "./Contents";
import { Code, CopyLink } from "./Copy";
import { ForkFigure } from "./ForkFigure";
import { PriceFigure } from "./PriceFigure";
import { BATCH_CODE, CLEAR_CODE, HASH_CODE, PROGRAM_ID, RUN_CODE } from "./snippets";

const SIMD = "https://github.com/solana-foundation/solana-improvement-documents/pull/498";
const EXPLORER = `https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`;
const LINK = "font-medium text-text underline decoration-text/30 underline-offset-4 hover:decoration-text";
const BODY = "max-w-[62ch] space-y-4 text-[17px] leading-[1.55] text-pretty text-muted [&_strong]:font-medium [&_strong]:text-text";

/** One section: the text on the left, what it talks about on the right. */
function Section({ id, title, children, aside }: { id: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} data-stop className="group border-t border-line pb-12 pt-[5.25rem]">
      <div className={aside ? "grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] xl:gap-14" : ""}>
        <div>
          <h2 className={`mb-5 text-balance ${NUMBER}`}>
            <Words text={title} />
            <CopyLink id={id} />
          </h2>
          <div className={aside ? BODY : BODY.replace("max-w-[62ch] ", "")}>{children}</div>
        </div>
        {aside && <Rise className="min-w-0">{aside}</Rise>}
      </div>
    </section>
  );
}

function Table({ head, rows, label }: { head: string[]; rows: ReactNode[][]; label: string }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full text-left text-[15px] sm:min-w-[30rem] sm:text-[17px]">
        <thead>
          <tr className="text-[15px] text-muted">
            {head.map((h) => (
              <th key={h} scope="col" className="pb-3 pr-4 font-normal last:pr-0 sm:pr-6">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">
              {r.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="py-3.5 pr-4 font-medium sm:pr-6">
                    {c}
                  </th>
                ) : (
                  <td key={j} className="py-3.5 pr-4 sm:pr-6 leading-[1.45] text-muted last:pr-0">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Docs() {
  return (
    <SmoothScroll>
      <main data-look="light" className={`relative font-sans ${GUTTER}`}>
        {/* On a phone it would sit on the text. */}
        <div className="max-sm:hidden">
          <ScrollMeter />
        </div>
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 gap-x-12 lg:grid-cols-[11rem_minmax(0,1fr)] xl:gap-x-16">
          <div className="contents lg:block max-lg:[&>details]:order-2">
            <Contents />
          </div>
          <article className="min-w-0 max-lg:contents">
            <section id="overview" data-stop className="flex min-w-0 flex-col pb-10 pt-24 max-lg:order-1 lg:min-h-svh lg:pb-8 lg:pt-7">
              <h1 className={`lg:max-w-[calc(100%-24rem)] ${H2}`}>
                <Words text="How TwoPeek works" now />
              </h1>
              <p className="mt-4 max-w-[68ch] text-[17px] leading-[1.5] text-pretty text-muted sm:text-lg sm:leading-[1.5]">
                TwoPeek is a sealed batch auction on Solana. Each batch collects orders across two leaders’ turns, opens them after it closes, and fills them
                all at one price. Trading isn’t open yet.
              </p>
              <Rise now delay={0.25} className="mt-6 lg:flex lg:max-h-[640px] lg:grow lg:flex-col">
                <BatchFigure />
              </Rise>
            </section>

            <div className="min-w-0 max-lg:order-3">
              <Section
                id="seal"
                title="Seal it"
                aside={<Code name="Seal an order in the browser" code={HASH_CODE} />}
              >
                <p>
                  An order is a <strong>side</strong>, a <strong>size</strong> and a <strong>limit</strong>: the most you’ll pay per SOL, or the least you’ll take.
                </p>
                <p>
                  Your browser adds a random salt and hashes it with your wallet, the market and the order. Only the hash goes to the chain, so leaders can count
                  the orders in an open batch but can’t read them. Your wallet is in the hash, so nobody can copy your hash and open it as theirs.
                </p>
                <p>
                  A sealed order also puts up a <strong>bond</strong> of 0.01 SOL. You get it back when your order opens.
                </p>
                <p>Keep the salt. Without it, nobody can open your order, including you.</p>
              </Section>

              <Section
                id="why-hash"
                title="Why a hash, not ZK"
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
                <p>
                  Sealed orders don’t use zero-knowledge proofs. We looked at them and chose a salted hash on purpose.
                </p>
                <p>
                  Each order only needs to stay hidden <strong>until the batch closes</strong>. After that, every order is opened, because one shared price is
                  worked out from the real sizes and limits, in public, on chain. A proof would keep secret something that is published a second later.
                </p>
                <p>
                  The hash already covers that window. Without the 32-byte salt nobody can guess the order behind it. It costs one SHA-256 on chain, and there is no
                  circuit or verifier to get wrong.
                </p>
                <p>
                  The protection from leaders comes from the batch, not from cryptography. The batch is split across two leaders, it has one price, and the fork
                  rule rolls it over if one leader is left alone with it. A proof wouldn’t change who orders the transactions.
                </p>
                <p>
                  The bond does the rest. An order that never opens loses it, so sealing orders you won’t stand behind costs money.
                </p>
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
                <p>
                  The two have to match the hash from before. That’s why nobody can change an order after seeing the others.
                </p>
                <p>
                  An order that never opens <strong>doesn’t fill and loses its bond</strong>. Otherwise people could seal many orders and open only the ones that turned out well.
                </p>
              </Section>

              <Section id="price" title="One price" aside={<PriceFigure />}>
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
                <p>
                  The smaller side fills in full. The larger side shares that amount in proportion to size. You never pay more than your limit or sell for less.
                </p>
              </Section>

              <Section id="rollover" title="If blocks are skipped" aside={<ForkFigure />}>
                <p>
                  A leader can miss its slots. Or the next leader can build past its blocks and leave them behind. Either way, those slots aren’t on the chain, and
                  one leader could end up with the whole batch.
                </p>
                <p>So at settlement the program counts how many of the two leader turns still have a slot in the batch:</p>
                <ul className="list-disc space-y-2 pl-5 marker:text-text">
                  <li>
                    <strong>Both leaders:</strong> the batch settles, even if a slot is missing.
                  </li>
                  <li>
                    <strong>One or none:</strong> the batch rolls over into the next one. Nobody loses a bond.
                  </li>
                </ul>
                <p>Try it: press a slot to take it off the chain.</p>
              </Section>

              <Section
                id="timing"
                title="Slots and timing"
                aside={
                  <div className="space-y-10">
                    <Table
                      label="Schedule settings"
                      head={["Setting", "Default", "What it sets"]}
                      rows={[
                        ["leaderSpan", String(S.leaderSpan), "Slots in a row that one leader builds"],
                        ["perLeader", String(S.perLeader), `Slots the batch takes from each leader, 1 to ${S.leaderSpan}`],
                        ["revealLen", String(S.revealLen), "Slots for opening orders after the batch closes"],
                      ]}
                    />
                    <Table
                      label="Times for each batch size"
                      head={["Slots from each leader", "Orders close", "Batch settles"]}
                      rows={[1, 2, 3, 4].map((k) => [k === S.perLeader ? `${k}, the default` : String(k), secs(2 * k), secs(3 * k)])}
                    />
                  </div>
                }
              >
                <p>
                  Solana gives each leader four slots in a row. A batch sits on a <strong>handover</strong>: it takes the last slots of one leader and the first slots of the next.
                </p>
                <p>With the default schedule that’s two slots from each, then two slots to open orders.</p>
                <p>Times count from the batch’s first slot, assume 400 ms slots, and give opening as many slots as each leader gives. Real slots vary.</p>
              </Section>

              <Section
                id="leader-span"
                title="Ready for 2-slot leaders"
                aside={
                  <Table
                    label="Batches with 4-slot and 2-slot leaders"
                    head={["", "4-slot leaders, today", "2-slot leaders"]}
                    rows={[
                      ["A new batch", "every 1.6 s", "every 0.8 s"],
                      ["Slots from each leader", "1 to 4", "1 or 2"],
                      ["Default batch", "half of each turn", "all of each turn"],
                      ["Orders close, 2-2-2", secs(4), secs(4)],
                      ["Fork rule", "both leaders must survive", "unchanged"],
                    ]}
                  />
                }
              >
                <p>
                  Solana may cut each leader’s turn from four slots to two. The proposal is{" "}
                  <a href={SIMD} target="_blank" rel="noreferrer" className={LINK}>
                    SIMD-0497
                  </a>
                  , behind one feature gate. Shorter turns mean less time for one leader to reorder or delay orders.
                </p>
                <p>
                  TwoPeek is built for both. The leader span is a setting, not a fixed number, and the site already reads it from the real leader schedule.{" "}
                  <strong>When the chain moves to two slots, TwoPeek changes one value.</strong>
                </p>
                <p>
                  Where it stands: proposed in March 2026 and given a concept ACK in April. The pull request was closed as stale in June 2026 without merging, so
                  the gate is not active. We follow it and will update this section when it moves.
                </p>
              </Section>

              <Section
                id="program"
                title="The program"
                aside={
                  <Table
                    label="The program's instructions"
                    head={["Instruction", "Who", "What it does"]}
                    rows={[
                      ["open_vault, deposit, withdraw", "You", "Your own vault for a market. Only you can withdraw from it."],
                      ["commit", "You", "Seals an order's hash into a batch and puts up the bond. Moves no tokens."],
                      ["reveal", "You", "Opens the order. Checks the hash and the fork rule, and locks what it can spend."],
                      ["settle", "Anyone", "One price for the batch, or rolls it over. Splits forfeited bonds."],
                      ["route_leftover", "Anyone", "Sends the unfilled part to the pair's Orca pool, within every limit."],
                      ["claim", "Anyone", "Pays each order back to its owner's vault."],
                      ["carry", "You", "Moves a sealed order from a rolled batch to a later one."],
                    ]}
                  />
                }
              >
                <p>
                  The on-chain program is written in Rust with Anchor. It is on devnet as{" "}
                  <a href={EXPLORER} target="_blank" rel="noreferrer" className={`${LINK} break-all font-mono text-[15px]`}>
                    {PROGRAM_ID}
                  </a>
                  , with a market for each of SOL, BTC and ETH against test USDC.
                </p>
                <p>
                  <strong>There is no admin key.</strong> Each market’s settings are fixed when it is made. Settling, the Orca step and claims are open to anyone,
                  and a claim can only pay the order’s owner.
                </p>
                <p>
                  A batch holds up to 32 orders. Orders that miss the batch price can go to Orca within 40 slots of settling. Those orders all get one Orca price
                  and never go past their limit. If nobody settles a batch within 150 slots, everything in it goes back, bonds included.
                </p>
                <p>
                  The clearing price runs from the same test cases as the site’s, so a receipt can’t disagree with the chain. The tests run the program with
                  Orca’s real program. The Orca step is tested but not on devnet yet, and the app doesn’t send orders to the program yet.
                </p>
              </Section>

              <Section
                id="code"
                title="In code"
                aside={
                  <div className="grid grid-cols-1 gap-3">
                    <Code name="Where a batch sits" code={BATCH_CODE} />
                    <Code name="Clear a batch" code={CLEAR_CODE} />
                  </div>
                }
              >
                <p>
                  The batch rules and the clearing price are plain TypeScript with no dependencies. This page, the landing page and the app all run on them.
                </p>
                <p>Slots, sizes and prices are whole numbers (bigint), so nothing is lost to rounding. Sizes here are hundredths of a SOL and prices are cents.</p>
                <p>To run the site yourself you need Node 20 or newer:</p>
                <Code name="Run it locally" code={RUN_CODE} />
              </Section>

              <Section id="questions" title="Fair questions">
                <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
                  {QUESTIONS.map(([t, d]) => (
                    <div key={t} className="max-w-[56ch] border-t border-line pt-4">
                      <h3 className="text-xl font-medium tracking-[-0.025em] text-text">{t}</h3>
                      <p className="mt-1.5">{d}</p>
                    </div>
                  ))}
                </div>
              </Section>

              <Section
                id="status"
                title="What works today"
                aside={
                  <Table
                    label="What works today"
                    head={["Part", "State"]}
                    rows={[
                      ["Batch rules and clearing price", "Built and tested"],
                      ["Site and swap screen", "Built, to try out"],
                      ["On-chain program", "On devnet, with a market per pair; the Orca step is tested, not on devnet yet"],
                      ["Sending orders from the app", "Next"],
                      ["Wallets", "Next, on devnet first"],
                    ]}
                  />
                }
              >
                <p>You can seal orders on the swap screen and watch them go through batches. No wallet is connected and no tokens move.</p>
                <div className="pt-2">
                  <Pill href="/app">Open the app</Pill>
                </div>
              </Section>
              <Section id="updates" title="Updates">
                <ol className="space-y-8">
                  {UPDATES.map((u) => (
                    <li key={u.date} className="grid gap-2 sm:grid-cols-[9rem_1fr] sm:gap-6">
                      <time className="font-medium text-text">{u.date}</time>
                      <ul className="list-disc space-y-1.5 pl-5 marker:text-text">
                        {u.items.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </Section>
            </div>
          </article>
        </div>
      </main>
    </SmoothScroll>
  );
}
