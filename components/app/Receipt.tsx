"use client";

// A devnet order's path, read from the chain: the batch window and the two
// leaders whose turns it spans, then each transaction of the order, with the
// slot it landed in. Every line links to the explorer, so none of it has to
// be taken on trust.
import type { Receipt as Path } from "@/lib/market/engine";
import { formatAmount, formatUnits } from "@/lib/market/units";

const EXPLORER = "https://explorer.solana.com";
const link = (kind: "tx" | "block" | "address", id: string) => `${EXPLORER}/${kind}/${id}?cluster=devnet`;
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const num = (n: bigint) => n.toLocaleString("en-US");

const SAYS = { seal: "Sealed", open: "Opened", carry: "Carried on", settle: "Settled", route: "Through Orca", claim: "Paid out" };

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline decoration-muted/40 underline-offset-2 hover:text-text hover:decoration-text">
      {children}
    </a>
  );
}

export function Receipt({ r, base }: { r: Path; base: string }) {
  const k = Number(r.commitEnd - r.commitStart) / 2;
  const turns = [0, 1].map((t) => ({
    from: r.commitStart + BigInt(t * k),
    to: r.commitStart + BigInt(t * k + k - 1),
    leader: r.leaders.length ? r.leaders[t * k] : null,
  }));
  const same = turns[0].leader !== null && turns[0].leader === turns[1].leader;
  const seal = r.legs.find((l) => l.what === "seal");
  const turnOf = (slot: bigint) => (slot < turns[1].from ? "first" : slot <= turns[1].to ? "second" : null);
  const sealTurn = seal ? turnOf(seal.slot) : null;

  return (
    <div className="mt-2 rounded-xl bg-mist px-3 py-2.5 text-[13px] tabular-nums">
      <p className="text-muted">
        Took orders in slots{" "}
        <Out href={link("block", String(r.commitStart))}>{num(r.commitStart)}</Out> to {num(r.commitEnd - 1n)}, two leader turns:
      </p>
      <ul className="mt-1 space-y-0.5">
        {turns.map((t, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{i ? "Second" : "First"} leader</span>
            <span className="font-mono">{t.leader ? <Out href={link("address", t.leader)}>{short(t.leader)}</Out> : "…"}</span>
          </li>
        ))}
      </ul>
      {same && <p className="mt-1 text-muted">One validator held both turns this time; the program counts turns, not validators.</p>}
      <ul className="mt-2 space-y-0.5 border-t border-white pt-2">
        {r.legs.map((l) => (
          <li key={l.sig} className="flex justify-between gap-3">
            <span>
              {SAYS[l.what]}
              {l.what === "seal" && sealTurn ? <span className="text-muted">, {sealTurn} turn</span> : null}
            </span>
            <span>
              <span className="text-muted">slot </span>
              <Out href={link("tx", l.sig)}>{num(l.slot)}</Out>
            </span>
          </li>
        ))}
      </ul>
      {(r.batchLots > 0n || r.orcaLots > 0n) && (
        <p className="mt-2 border-t border-white pt-2 text-muted">
          {r.batchLots > 0n && `${formatAmount(r.batchLots)} ${base} in the batch${r.batchPrice !== null ? ` at ${formatUnits(r.batchPrice, 2)}` : ""}`}
          {r.batchLots > 0n && r.orcaLots > 0n && ", "}
          {r.orcaLots > 0n && `${formatAmount(r.orcaLots)} ${base} through Orca`}
        </p>
      )}
    </div>
  );
}
