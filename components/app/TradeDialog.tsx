"use client";

// The two pop-ups trading needs: pick a wallet, then (once) get test tokens
// and approve. Both sit over the form and go when they're done.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE } from "@/components/landing/type";
import { chooseWallet, closeDialog, finishSetup, useTrade } from "./useTrade";

const BUTTON =
  "w-full cursor-pointer rounded-full bg-ink py-4 text-lg font-medium text-white [transition:scale_.3s,opacity_.3s] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.97] disabled:cursor-wait disabled:opacity-50";

/** Set once the person says their wallet is on devnet; asked again in a new browser. */
const ON_DEVNET = "twopeek.walletOnDevnet";

function Step({ done, title, children }: { done: boolean; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${done ? "bg-ink text-white" : "bg-mist text-muted"}`} aria-hidden>
        {done ? "✓" : "•"}
      </span>
      <span>
        <span className="block text-[17px] font-medium">{title}</span>
        <span className="mt-0.5 block text-[15px] leading-snug text-muted">{children}</span>
      </span>
    </li>
  );
}

export function TradeDialog() {
  const t = useTrade();
  const d = t.dialog;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!d) return;
    box.current?.querySelector<HTMLElement>("button")?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && t.stage === "idle" && closeDialog();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [d, t.stage]);

  const busy = t.stage !== "idle";
  // The site can't see or change the wallet's network, and a wallet on mainnet
  // previews these devnet transactions as failing. So the person sets it first.
  const [onDevnet, setOnDevnet] = useState(() => typeof localStorage !== "undefined" && localStorage.getItem(ON_DEVNET) === "1");
  const tick = (v: boolean) => {
    setOnDevnet(v);
    if (v) localStorage.setItem(ON_DEVNET, "1");
    else localStorage.removeItem(ON_DEVNET);
  };
  const signs = d?.kind === "setup" && d.setup.approve;
  const label = t.stage === "faucet" ? "Sending test tokens…" : t.stage === "wallet" ? "Approve in your wallet…" : d?.kind === "setup" && d.setup.approve ? (d.setup.tokens ? "Get tokens and approve" : "Approve and trade") : "Get test tokens";

  return (
    <AnimatePresence>
      {d && (
        <motion.div key="veil" className="fixed inset-0 z-[120] grid place-items-center bg-ink/25 p-4 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !busy && closeDialog()}>
          <motion.div
            ref={box}
            role="dialog"
            aria-modal
            aria-labelledby="trade-dialog-title"
            className="w-full max-w-[420px] rounded-[28px] bg-white p-6 font-sans text-text shadow-[0_5px_0_var(--steel)]"
            initial={{ y: 28, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="trade-dialog-title" className="text-2xl font-medium tracking-[-0.03em]">
                {d.kind === "wallets" ? "Connect a wallet" : d.setup.approve ? "Ready to trade on devnet" : "Out of test tokens"}
              </h2>
              <button type="button" onClick={closeDialog} disabled={busy} aria-label="Close" className="-mr-1 -mt-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-mist hover:text-text disabled:opacity-40">
                <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                  <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {d.kind === "wallets" ? (
              <>
                <p className="mt-1.5 text-[15px] leading-snug text-muted">Devnet only: you trade test tokens, free from our faucet. Set your wallet to devnet first.</p>
                {t.wallets.length ? (
                  <ul className="mt-5 space-y-2">
                    {t.wallets.map((w) => (
                      <li key={w.name}>
                        <button
                          type="button"
                          onClick={() => void chooseWallet(w)}
                          className="flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-mist px-4 py-3.5 text-left text-[17px] font-medium transition-colors hover:bg-line focus-visible:outline-2 focus-visible:outline-ink"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={w.icon} alt="" className="size-8 rounded-lg" />
                          {w.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-5 rounded-2xl bg-mist px-4 py-3.5 text-[15px] leading-snug">
                    No Solana wallet in this browser. Install{" "}
                    <a className="font-medium underline underline-offset-4" href="https://phantom.com/download" target="_blank" rel="noreferrer">
                      Phantom
                    </a>{" "}
                    or{" "}
                    <a className="font-medium underline underline-offset-4" href="https://solflare.com/download" target="_blank" rel="noreferrer">
                      Solflare
                    </a>
                    , then reload this page.
                  </p>
                )}
              </>
            ) : (
              <>
                <ol className="mt-5 space-y-4">
                  {signs && (
                    <Step done={onDevnet} title="Your wallet on devnet">
                      <>
                        A wallet on mainnet tries these transactions there, where our test tokens don’t exist, and warns they’ll fail. In Phantom: Settings, Developer Settings, turn on Testnet Mode and pick Solana Devnet. In Solflare: Settings, Network, Devnet.
                        <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 font-medium text-text">
                          <input type="checkbox" checked={onDevnet} onChange={(e) => tick(e.target.checked)} disabled={busy} className="size-[18px] cursor-pointer accent-[var(--ink)]" />
                          My wallet is on devnet
                        </label>
                      </>
                    </Step>
                  )}
                  {(d.setup.tokens || d.setup.approve) && (
                    <Step done={!d.setup.tokens || t.stage === "wallet"} title="Test tokens">
                      tUSDC, tSOL, tBTC and tETH from our faucet, and a little devnet SOL for fees. Free; they’re worth nothing.
                    </Step>
                  )}
                  {d.setup.approve && (
                    <Step done={false} title="Approve once">
                      One signature. When an order you sealed opens, TwoPeek takes exactly its amount from your wallet; until then your tokens stay there. A key kept in this browser seals your orders, so you won’t be asked again.
                    </Step>
                  )}
                </ol>
                {t.error && <p className="mt-4 rounded-2xl bg-mist px-4 py-3 text-[15px] leading-snug">{t.error}</p>}
                <button type="button" onClick={() => void finishSetup()} disabled={busy || (signs && !onDevnet)} className={`${BUTTON} mt-6 disabled:cursor-not-allowed`}>
                  {label}
                </button>
              </>
            )}
            {d.kind === "wallets" && t.error && <p className="mt-4 rounded-2xl bg-mist px-4 py-3 text-[15px] leading-snug">{t.error}</p>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
