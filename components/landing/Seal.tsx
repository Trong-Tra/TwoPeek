"use client";

// An order card scrambles into its commitment as you scroll. The hash is real:
// SHA-256 of the order and a salt made in this browser. The program's exact
// encoding comes with M5; this shows the idea.
import { motion, useMotionValueEvent, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { usePinProgress } from "./pin";

const ORDER = { side: "buy", size: "1.50 SOL", limit: "141.60" };
const HEX = "0123456789abcdef";

const toHex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

function useCommitment() {
  const [v, setV] = useState<{ salt: string; hash: string } | null>(null);
  useEffect(() => {
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const msg = `${ORDER.side}|${ORDER.size}|${ORDER.limit}|${salt}`;
    void crypto.subtle.digest("SHA-256", new TextEncoder().encode(msg)).then((h) => setV({ salt, hash: toHex(h) }));
  }, []);
  return v;
}

/** Plain text turning into the hash, left to right, with a short scramble at the edge. */
function morph(plain: string, hash: string, q: number, tick: number) {
  const n = hash.length;
  const edge = q * (n + 6);
  let out = "";
  for (let i = 0; i < n; i++) {
    if (i < edge - 6) out += hash[i];
    else if (i < edge) out += HEX[(i * 7 + tick) % 16];
    else out += plain[i] ?? " ";
  }
  return out;
}

export function Seal() {
  const ref = useRef<HTMLElement>(null);
  const p = usePinProgress(ref);
  const c = useCommitment();
  const [q, setQ] = useState(0);
  useMotionValueEvent(p, "change", (v) => setQ(Math.min(1, Math.max(0, (v - 0.15) / 0.5))));

  const field = (k: string, v: string) => (k.padEnd(7, " ") + v).padEnd(16, " ").slice(0, 16);
  const plain =
    field("side", ORDER.side) + field("size", ORDER.size) + field("limit", ORDER.limit) + field("salt", c ? `${c.salt.slice(0, 6)}…` : "");
  const hash = c?.hash ?? "".padEnd(64, "·");
  const text = morph(plain, hash, q, Math.floor(q * 40));
  const lines = [text.slice(0, 16), text.slice(16, 32), text.slice(32, 48), text.slice(48, 64)];

  const sealedO = useTransform(p, [0.62, 0.72], [0, 1]);
  const cardScale = useTransform(p, [0.66, 0.86], [1, 0.82]);
  const cardBorder = useTransform(p, [0.15, 0.65], ["#7cc4ff", "#3a4458"]);

  return (
    <section id="seal" ref={ref} className="relative h-[220vh]">
      <div className="sticky top-0 flex h-screen flex-col justify-center gap-10 px-5 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:px-16">
        <div className="max-w-md shrink-0">
          <h2 className="font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
            Your order goes in sealed.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-text/75">
            Before it leaves your wallet, the app hashes the side, size and limit with a secret salt. Leaders put the hash in their
            slots. They can&apos;t read it, and you can&apos;t change it later: at reveal, the order must match the hash.
          </p>
          <motion.p style={{ opacity: sealedO }} className="mt-6 text-sm leading-relaxed text-muted">
            This hash was made just now in your browser, with a fresh salt.
          </motion.p>
        </div>

        <motion.figure
          style={{ scale: cardScale, borderColor: cardBorder }}
          className="w-full max-w-[30rem] rounded-2xl border bg-surface/80 p-6 sm:p-8"
          aria-label={c ? `Order buy 1.50 SOL limit 141.60, sealed as hash ${c.hash}` : "Order being sealed"}
        >
          <div className="flex items-center justify-between font-mono text-[11px] text-muted">
            <span>{q < 1 ? "your order" : "what the leader sees"}</span>
            <span>sha-256</span>
          </div>
          <pre className="mt-5 font-mono text-[15px] leading-[1.9] tracking-[0.06em] text-text sm:text-lg" aria-hidden>
            {lines.map((l, i) => (
              <span key={i} className="block whitespace-pre">
                {l}
              </span>
            ))}
          </pre>
          <motion.div style={{ opacity: sealedO }} className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5 text-center font-mono text-[11px]">
            {["side", "size", "limit"].map((f) => (
              <span key={f} className="rounded-md border border-line px-2 py-1.5 text-muted line-through decoration-sell/70">
                {f}
              </span>
            ))}
          </motion.div>
        </motion.figure>
      </div>
    </section>
  );
}
