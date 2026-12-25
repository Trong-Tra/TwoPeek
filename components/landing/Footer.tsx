import Image from "next/image";

/** Last word: what is real, what is simulated. */
export function Footer() {
  return (
    <footer className="border-t border-line px-5 py-20 sm:px-10 lg:px-16">
      <div className="mx-auto flex max-w-6xl flex-col gap-12 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="max-w-[18ch] font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
            Sealed. Split across two leaders. One price.
          </p>
          <p className="mt-5 max-w-[60ch] text-sm leading-relaxed text-muted">
            Real today: the slots, leaders and skips you saw, the batch windows and the fork rule, the clearing maths. Simulated today:
            the orders and prices. The on-chain program and wallet come next, on devnet first.
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-sm text-muted">
          <Image src="/logo/TwoPeek-logo-light.svg" alt="" width={14} height={20} />
          TwoPeek · Solana Winter Challenge
        </div>
      </div>
    </footer>
  );
}
