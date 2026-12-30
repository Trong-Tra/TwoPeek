// Sending transactions with a key the browser holds: sign ahead, send the
// moment a window opens, resend the same bytes until the chain has it. One
// signature, so a resent copy can only land once.
import {
  appendTransactionMessageInstructions,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Address,
  type Base64EncodedWireTransaction,
  type Instruction,
  type Rpc,
  type Signature,
  type SolanaRpcApi,
  type TransactionSigner,
} from "@solana/kit";

export type Chain = Rpc<SolanaRpcApi>;
export type Signed = { sig: Signature; wire: Base64EncodedWireTransaction };

export class TxFailed extends Error {
  constructor(
    public sig: string,
    public code: number | null,
    public slot: bigint | null,
    logs: string[],
  ) {
    super(`${sig} failed${code !== null ? ` (${code})` : ""}\n${logs.join("\n")}`);
  }
}

/** A devnet slot, about; only to sleep less often while far from a slot. */
const SLOT_MS = 200;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function blockhash(rpc: Chain) {
  return (await rpc.getLatestBlockhash({ commitment: "confirmed" }).send()).value;
}

/** Builds and signs now, to send later: a blockhash lasts about a minute. */
export async function prepare(rpc: Chain, payer: TransactionSigner, ixs: Instruction[], bh?: Awaited<ReturnType<typeof blockhash>>): Promise<Signed> {
  const life = bh ?? (await blockhash(rpc));
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(life, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  );
  const tx = await signTransactionMessageWithSigners(msg);
  return { sig: getSignatureFromTransaction(tx), wire: getBase64EncodedWireTransaction(tx) };
}

/** Sends once, without the RPC's own retries or a simulation first: a window of a few slots can't wait for either. */
export function fire(rpc: Chain, t: Signed) {
  return rpc.sendTransaction(t.wire, { encoding: "base64", skipPreflight: true, maxRetries: 0n }).send();
}

/** The program's error number, from a failed transaction's status. */
function codeOf(err: unknown): number | null {
  const e = err as { InstructionError?: [number, { Custom?: number | bigint }] };
  const c = e?.InstructionError?.[1]?.Custom;
  return c === undefined ? null : Number(c);
}

/**
 * Sends `t` and waits until it is confirmed, resending the same bytes until
 * the chain has seen it. Throws TxFailed with the program's error number.
 */
export async function land(rpc: Chain, t: Signed, { poll = 400, tries = 90, resends = 20 } = {}): Promise<bigint> {
  await fire(rpc, t);
  for (let i = 0; i < tries; i++) {
    await sleep(poll);
    const s = (await rpc.getSignatureStatuses([t.sig]).send().catch(() => ({ value: [null] }))).value[0];
    if (s?.err) {
      const tx = await rpc
        .getTransaction(t.sig, { commitment: "confirmed", encoding: "json", maxSupportedTransactionVersion: 0 })
        .send()
        .catch(() => null);
      throw new TxFailed(t.sig, codeOf(s.err), s.slot, (tx?.meta?.logMessages ?? []) as string[]);
    }
    if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return s.slot;
    if (!s && i < resends) fire(rpc, t).catch(() => {});
  }
  throw new Error(`${t.sig} not confirmed`);
}

export const send = async (rpc: Chain, payer: TransactionSigner, ixs: Instruction[]) => land(rpc, await prepare(rpc, payer, ixs));

export const slotNow = async (rpc: Chain) => rpc.getSlot({ commitment: "processed" }).send();

/** Waits until the chain is at `slot` or past it; returns the slot it saw. */
export async function untilSlot(rpc: Chain, slot: bigint, every = 200): Promise<bigint> {
  for (;;) {
    const now = await slotNow(rpc).catch(() => null);
    if (now !== null && now >= slot) return now;
    // Far off: check less often. Close: every `every` ms.
    await sleep(now !== null && slot - now > 10n ? Number(slot - now - 5n) * SLOT_MS : every);
  }
}

/** Raw account data, or null if there is none. */
export async function accountData(rpc: Chain, a: Address, commitment: "processed" | "confirmed" = "confirmed"): Promise<Uint8Array | null> {
  const { value } = await rpc.getAccountInfo(a, { encoding: "base64", commitment }).send();
  return value ? Uint8Array.from(atob(value.data[0]), (c) => c.charCodeAt(0)) : null;
}

export async function accountsData(rpc: Chain, as: Address[]): Promise<(Uint8Array | null)[]> {
  const { value } = await rpc.getMultipleAccounts(as, { encoding: "base64", commitment: "confirmed" }).send();
  return value.map((v) => (v ? Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0)) : null));
}

/** The validator leading each slot from `start`, `n` of them. */
export const slotLeaders = async (rpc: Chain, start: bigint, n: number): Promise<string[]> => (await rpc.getSlotLeaders(start, n).send()).map(String);
