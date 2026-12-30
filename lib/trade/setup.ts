// What a wallet needs before it can trade on devnet, and the one transaction
// that sets it up: its token accounts, an approval per test token naming its
// trader record, and the browser's trading key on that record.
import { createNoopSigner, type Address, type Instruction } from "@solana/kit";
import { approveIx, ataOf, createAtaIx, decodeTokenAccount, decodeTrader, ix, pubkeyArg, SYSTEM, traderPda } from "./program";
import { accountsData, type Chain } from "./send";

/** Approve once for test tokens: as much as a u64 holds. The program still moves only what each order opens with. */
export const ALLOWANCE = (1n << 64n) - 1n;
/** The trading key pays bonds (returned) and fees; below this it needs more. */
export const KEY_LOW = 30_000_000n;

export type Holding = { mint: Address; ata: Address; amount: bigint; approved: boolean };
export type Readiness = {
  /** The trader record names this browser's key. */
  keySet: boolean;
  holdings: Map<string, Holding>;
  walletSol: bigint;
  keySol: bigint;
};

export async function readiness(rpc: Chain, owner: Address, key: Address, mints: Address[]): Promise<Readiness> {
  const trader = await traderPda(owner);
  const atas = await Promise.all(mints.map((m) => ataOf(owner, m)));
  const [traderData, ...tokens] = await accountsData(rpc, [trader, ...atas]);
  const [walletSol, keySol] = await Promise.all([rpc.getBalance(owner, { commitment: "confirmed" }).send(), rpc.getBalance(key, { commitment: "confirmed" }).send()]);
  const holdings = new Map<string, Holding>();
  mints.forEach((mint, i) => {
    const t = tokens[i] ? decodeTokenAccount(tokens[i]) : null;
    holdings.set(mint, { mint, ata: atas[i], amount: t?.amount ?? 0n, approved: !!t && t.delegate === trader && t.delegated >= ALLOWANCE / 2n });
  });
  return { keySet: !!traderData && decodeTrader(traderData).key === key, holdings, walletSol: walletSol.value, keySol: keySol.value };
}

/** Ready to trade every pair: the key is set and every test token is approved. */
export const enabled = (r: Readiness) => r.keySet && [...r.holdings.values()].every((h) => h.approved);

/** The wallet's one signature: token accounts it lacks, approvals, and the trading key. */
export async function enableIxs(owner: Address, key: Address, r: Readiness): Promise<Instruction[]> {
  const me = createNoopSigner(owner);
  const trader = await traderPda(owner);
  const out: Instruction[] = [];
  for (const h of r.holdings.values()) {
    if (h.approved) continue;
    out.push(await createAtaIx(me, owner, h.mint));
    out.push(approveIx(h.ata, trader, me, ALLOWANCE));
  }
  if (!r.keySet) out.push(ix("set_key", { owner: me, trader, system_program: SYSTEM }, pubkeyArg(key)));
  return out;
}
