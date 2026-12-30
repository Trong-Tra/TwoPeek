// A small TwoPeek client for scripts: instructions from the IDL, PDAs, the
// order hash and a send that waits for confirmation. No React, no wallet.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getAddressEncoder,
  getBase64EncodedWireTransaction,
  getProgramDerivedAddress,
  getSignatureFromTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from "@solana/kit";

export const IDL = JSON.parse(readFileSync("program/target/idl/twopeek.json", "utf8"));
export const PROGRAM = address(IDL.address);
export const SYSTEM = address("11111111111111111111111111111111");
export const SLOT_HASHES = address("SysvarS1otHashes111111111111111111111111111");
export const MEMO = address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
export const WHIRLPOOL = address("whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc");

const enc = getAddressEncoder();
export const txt = (s) => new TextEncoder().encode(s);
export const u64 = (n) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(n), true);
  return b;
};
export const u8 = (n) => new Uint8Array([n]);
/** An address as an instruction argument: its 32 bytes. */
export const pubkey = (a) => new Uint8Array(enc.encode(address(a)));
const bytes = (s) => (typeof s === "string" ? enc.encode(address(s)) : s);
export const pda = async (...seeds) => (await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: seeds.map(bytes) }))[0];

/** sha256(owner ‖ market ‖ side ‖ size ‖ limit ‖ salt), as the program checks it. */
export function orderHash(owner, market, side, size, limit, salt) {
  return new Uint8Array(createHash("sha256").update(bytes(owner)).update(bytes(market)).update(u8(side)).update(u64(size)).update(u64(limit)).update(salt).digest());
}

/** The schedule is part of a market's address, one byte each. */
export const marketPda = (base, quote, pool, { leaderSpan, perLeader, revealLen }) =>
  pda(txt("market"), base, quote, pool, new Uint8Array([Number(leaderSpan), Number(perLeader), Number(revealLen)]));
export const escrowPda = (market, mint) => pda(txt("escrow"), market, mint);
/** The owner's trader record: their trading key, and the address their token approvals name. */
export const traderPda = (owner) => pda(txt("trader"), owner);
export const batchPda = (market, id) => pda(txt("batch"), market, u64(id));
export const commitmentPda = (market, owner, hash) => pda(txt("commit"), market, owner, hash);

/** The batch schedule (k-k-k), mirroring the program's schedule.rs. */
export function windowOf(id, { leaderSpan, perLeader, revealLen }) {
  const h = BigInt(id) * BigInt(leaderSpan);
  const commitStart = h - BigInt(perLeader);
  const commitEnd = h + BigInt(perLeader);
  return { id: BigInt(id), commitStart, commitEnd, revealEnd: commitEnd + BigInt(revealLen) };
}

export async function client({ rpcUrl, keypair }) {
  const rpc = createSolanaRpc(rpcUrl);
  const payer = await createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(readFileSync(keypair, "utf8"))));

  /** An instruction from the IDL: accounts by name, args already encoded. A signer account is the payer unless given a signer. */
  function ix(name, accounts, ...args) {
    const def = IDL.instructions.find((i) => i.name === name);
    if (!def) throw new Error(`no instruction ${name}`);
    const data = new Uint8Array([...def.discriminator, ...args.flatMap((a) => [...a])]);
    return {
      programAddress: PROGRAM,
      data,
      accounts: def.accounts.map((a) => {
        const v = accounts[a.name];
        if (!v) throw new Error(`${name}: missing account ${a.name}`);
        const role = a.signer ? (a.writable ? AccountRole.WRITABLE_SIGNER : AccountRole.READONLY_SIGNER) : a.writable ? AccountRole.WRITABLE : AccountRole.READONLY;
        const s = typeof v === "object" && v.address ? v : payer;
        return a.signer ? { address: s.address, role, signer: s } : { address: address(v), role };
      }),
    };
  }

  /** Public RPCs answer 429 when pressed; wait a moment and ask again. */
  async function patient(call) {
    for (let i = 0; ; i++) {
      try {
        return await call();
      } catch (e) {
        if (i >= 8 || !String(e?.message ?? e).includes("429")) throw e;
        await new Promise((r) => setTimeout(r, 300 * (i + 1)));
      }
    }
  }

  /** Builds and signs a transaction now, to send later: blockhashes last ~150 slots. */
  async function prepare(ixs) {
    const { value: bh } = await patient(() => rpc.getLatestBlockhash({ commitment: "confirmed" }).send());
    const msg = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(payer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
      (m) => appendTransactionMessageInstructions(ixs, m),
    );
    const tx = await signTransactionMessageWithSigners(msg);
    return { sig: getSignatureFromTransaction(tx), wire: getBase64EncodedWireTransaction(tx) };
  }

  /**
   * Sends a prepared transaction and waits for `confirmed`; throws with the program logs on failure.
   * Until the chain has seen it, the same signed bytes go out again every poll: one signature, so it
   * can only land once, and a copy that reaches the next leader lands sooner.
   */
  async function submit({ sig, wire }, { poll = 400, tries = 150, resends = 20 } = {}) {
    const out = () => rpc.sendTransaction(wire, { encoding: "base64", skipPreflight: !process.env.PREFLIGHT, preflightCommitment: "processed", maxRetries: 0n }).send();
    await patient(out);
    for (let i = 0; i < tries; i++) {
      await new Promise((r) => setTimeout(r, poll));
      const { value } = await rpc.getSignatureStatuses([sig]).send().catch(() => ({ value: [null] }));
      const s = value[0];
      if (!s && i < resends) out().catch(() => {});
      if (s?.err) {
        const t = await rpc.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }).send().catch(() => null);
        const err = new Error(`${sig} failed: ${JSON.stringify(s.err, (_, v) => (typeof v === "bigint" ? String(v) : v))}\n${(t?.meta?.logMessages ?? []).join("\n")}`);
        err.slot = s.slot;
        throw err;
      }
      if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return { sig, slot: s.slot };
    }
    throw new Error(`${sig} not confirmed`);
  }

  const send = async (ixs, opts) => submit(await prepare(ixs), opts);

  const exists = async (a) => (await rpc.getAccountInfo(address(a), { encoding: "base64", commitment: "confirmed" }).send()).value !== null;
  const account = async (a) => {
    const { value } = await rpc.getAccountInfo(address(a), { encoding: "base64", commitment: "confirmed" }).send();
    return value && Buffer.from(value.data[0], "base64");
  };
  const tokenAmount = async (a) => BigInt((await rpc.getTokenAccountBalance(address(a), { commitment: "confirmed" }).send()).value.amount);
  const slot = async () => (await rpc.getSlot({ commitment: "processed" }).send());

  return { rpc, payer, ix, send, prepare, submit, exists, account, tokenAmount, slot };
}

/** Decodes a Batch account (layout from state.rs). */
export function decodeBatch(d) {
  let o = 8;
  const pk = () => ((o += 32), d.subarray(o - 32, o));
  const r8 = () => d[o++];
  const r16 = () => ((o += 2), d.readUInt16LE(o - 2));
  const r64 = () => ((o += 8), d.readBigUInt64LE(o - 8));
  pk();
  const id = r64();
  const state = r8();
  const commits = r16();
  const n = ((o += 4), d.readUInt32LE(o - 4));
  const orders = [];
  for (let i = 0; i < n; i++) orders.push({ side: r8(), size: r64(), limit: r64(), fill: r64(), routedBase: r64(), routedQuote: r64() });
  return { id, state, commits, orders, price: r64(), volume: r64(), bondShare: r64(), longSide: r8(), routeBy: r64() };
}
