// The TwoPeek program as the browser sends to it: addresses, instructions from
// the IDL (lib/trade/idl.json, copied from program/target/idl), and the
// accounts it reads back. Mirrors scripts/twopeek-client.mjs, without Node.
import { AccountRole, address, getAddressDecoder, getAddressEncoder, getProgramDerivedAddress, type Address, type Instruction, type TransactionSigner } from "@solana/kit";
import idl from "./idl.json";

export const PROGRAM = address(idl.address);
export const SYSTEM = address("11111111111111111111111111111111");
export const TOKEN = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const ATA_PROGRAM = address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
export const SLOT_HASHES = address("SysvarS1otHashes111111111111111111111111111");
export const MEMO = address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
export const WHIRLPOOL = address("whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc");
const COMPUTE = address("ComputeBudget111111111111111111111111111111");

const enc = getAddressEncoder();
const dec = getAddressDecoder();
const txt = (s: string) => new TextEncoder().encode(s);
export const bytesOf = (a: Address) => new Uint8Array(enc.encode(a));
/** An address as an instruction argument: its 32 bytes. */
export const pubkeyArg = bytesOf;
export const u64 = (n: bigint) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, n, true);
  return b;
};
export const u8 = (n: number) => new Uint8Array([n]);

async function pda(...seeds: (Address | Uint8Array)[]): Promise<Address> {
  const [a] = await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: seeds.map((s) => (typeof s === "string" ? enc.encode(s) : s)) });
  return a;
}
export const traderPda = (owner: Address) => pda(txt("trader"), owner);
export const escrowPda = (market: Address, mint: Address) => pda(txt("escrow"), market, mint);
export const batchPda = (market: Address, id: bigint) => pda(txt("batch"), market, u64(id));
export const commitmentPda = (market: Address, owner: Address, hash: Uint8Array) => pda(txt("commit"), market, owner, hash);

export async function ataOf(owner: Address, mint: Address): Promise<Address> {
  const [a] = await getProgramDerivedAddress({ programAddress: ATA_PROGRAM, seeds: [enc.encode(owner), enc.encode(TOKEN), enc.encode(mint)] });
  return a;
}

type Accounts = Record<string, Address | TransactionSigner>;

/** An instruction by its IDL name: accounts by name (a signer where the IDL wants one), args already encoded. */
export function ix(name: string, accounts: Accounts, ...args: Uint8Array[]): Instruction {
  const def = idl.instructions.find((i) => i.name === name);
  if (!def) throw new Error(`no instruction ${name}`);
  const data = new Uint8Array([...def.discriminator, ...args.flatMap((a) => [...a])]);
  return {
    programAddress: PROGRAM,
    data,
    accounts: def.accounts.map((a) => {
      const v = accounts[a.name];
      if (!v) throw new Error(`${name}: missing account ${a.name}`);
      const w = "writable" in a && a.writable;
      if ("signer" in a && a.signer) {
        if (typeof v === "string") throw new Error(`${name}: ${a.name} must sign`);
        return { address: v.address, role: w ? AccountRole.WRITABLE_SIGNER : AccountRole.READONLY_SIGNER, signer: v };
      }
      return { address: typeof v === "string" ? v : v.address, role: w ? AccountRole.WRITABLE : AccountRole.READONLY };
    }),
  } as Instruction;
}

/** Pay a little more per compute unit, so a transaction lands inside a window only a few slots long. */
export const priorityFee = (microLamports = 200_000n): Instruction => ({ programAddress: COMPUTE, accounts: [], data: new Uint8Array([3, ...u64(microLamports)]) });
export const computeLimit = (units: number): Instruction => {
  const d = new Uint8Array(5);
  d[0] = 2;
  new DataView(d.buffer).setUint32(1, units, true);
  return { programAddress: COMPUTE, accounts: [], data: d };
};

/** The approve instruction of the SPL token program: `delegate` may move up to `amount` from `source`. */
export const approveIx = (source: Address, delegate: Address, owner: TransactionSigner, amount: bigint): Instruction =>
  ({
    programAddress: TOKEN,
    accounts: [
      { address: source, role: AccountRole.WRITABLE },
      { address: delegate, role: AccountRole.READONLY },
      { address: owner.address, role: AccountRole.READONLY_SIGNER, signer: owner },
    ],
    data: new Uint8Array([4, ...u64(amount)]),
  }) as Instruction;

/** Creates `owner`'s token account for `mint` if it isn't there yet. */
export const createAtaIx = async (payer: TransactionSigner, owner: Address, mint: Address): Promise<Instruction> =>
  ({
    programAddress: ATA_PROGRAM,
    accounts: [
      { address: payer.address, role: AccountRole.WRITABLE_SIGNER, signer: payer },
      { address: await ataOf(owner, mint), role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY },
      { address: mint, role: AccountRole.READONLY },
      { address: SYSTEM, role: AccountRole.READONLY },
      { address: TOKEN, role: AccountRole.READONLY },
    ],
    data: new Uint8Array([1]),
  }) as Instruction;

/** Moves SOL with the system program. */
export const transferSolIx = (from: TransactionSigner, to: Address, lamports: bigint): Instruction => {
  const d = new Uint8Array(12);
  new DataView(d.buffer).setUint32(0, 2, true);
  d.set(u64(lamports), 4);
  return {
    programAddress: SYSTEM,
    accounts: [
      { address: from.address, role: AccountRole.WRITABLE_SIGNER, signer: from },
      { address: to, role: AccountRole.WRITABLE },
    ],
    data: d,
  } as Instruction;
};

// Account layouts (program/programs/twopeek/src/state.rs), after the 8-byte discriminator.
class Reader {
  o = 8;
  v: DataView;
  constructor(public d: Uint8Array) {
    this.v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  }
  key = () => dec.decode(this.d.subarray((this.o += 32) - 32, this.o));
  u8 = () => this.d[this.o++];
  u16 = () => ((this.o += 2), this.v.getUint16(this.o - 2, true));
  u32 = () => ((this.o += 4), this.v.getUint32(this.o - 4, true));
  u64 = () => ((this.o += 8), this.v.getBigUint64(this.o - 8, true));
  skip = (n: number) => void (this.o += n);
}

export const BATCH_OPEN = 0;
export const BATCH_SETTLED = 1;
export const BATCH_ROLLED = 2;
export type BatchOrder = { side: number; size: bigint; limit: bigint; fill: bigint; routedBase: bigint; routedQuote: bigint };
export type BatchAccount = { id: bigint; state: number; commits: number; orders: BatchOrder[]; price: bigint; volume: bigint; longSide: number; routeBy: bigint };

export function decodeBatch(d: Uint8Array): BatchAccount {
  const r = new Reader(d);
  r.key();
  const id = r.u64();
  const state = r.u8();
  const commits = r.u16();
  const n = r.u32();
  const orders: BatchOrder[] = [];
  for (let i = 0; i < n; i++) orders.push({ side: r.u8(), size: r.u64(), limit: r.u64(), fill: r.u64(), routedBase: r.u64(), routedQuote: r.u64() });
  const price = r.u64();
  const volume = r.u64();
  r.u64();
  const longSide = r.u8();
  return { id, state, commits, orders, price, volume, longSide, routeBy: r.u64() };
}

export const SEALED = 0;
export const REVEALED = 1;
export type CommitmentAccount = { owner: Address; payer: Address; batch: bigint; state: number; index: number };

export function decodeCommitment(d: Uint8Array): CommitmentAccount {
  const r = new Reader(d);
  r.key();
  const owner = r.key();
  const payer = r.key();
  const batch = r.u64();
  r.skip(32);
  r.u64();
  return { owner, payer, batch, state: r.u8(), index: r.u8() };
}

export function decodeTrader(d: Uint8Array): { owner: Address; key: Address } {
  const r = new Reader(d);
  return { owner: r.key(), key: r.key() };
}

/** An SPL token account: what it holds, and who may move how much of it. */
export function decodeTokenAccount(d: Uint8Array): { amount: bigint; delegate: Address | null; delegated: bigint } {
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const amount = v.getBigUint64(64, true);
  const has = v.getUint32(72, true) === 1;
  return { amount, delegate: has ? dec.decode(d.subarray(76, 108)) : null, delegated: v.getBigUint64(121, true) };
}

/** One batch's slot ranges, half-open, as schedule.rs computes them. */
export type Schedule = { leaderSpan: bigint; perLeader: bigint; revealLen: bigint };
export function windowOf(id: bigint, s: Schedule) {
  const h = id * s.leaderSpan;
  const commitEnd = h + s.perLeader;
  return { id, commitStart: h - s.perLeader, commitEnd, revealEnd: commitEnd + s.revealLen };
}
/** The first batch whose commit window opens at or after `slot`. */
export function batchOpeningFrom(slot: bigint, s: Schedule): bigint {
  return (slot + s.perLeader + s.leaderSpan - 1n) / s.leaderSpan;
}

/** The SPL token program's transfer: `amount` from `source` to `dest`, signed by `source`'s owner. */
export const transferTokenIx = (source: Address, dest: Address, owner: TransactionSigner, amount: bigint): Instruction =>
  ({
    programAddress: TOKEN,
    accounts: [
      { address: source, role: AccountRole.WRITABLE },
      { address: dest, role: AccountRole.WRITABLE },
      { address: owner.address, role: AccountRole.READONLY_SIGNER, signer: owner },
    ],
    data: new Uint8Array([3, ...u64(amount)]),
  }) as Instruction;

/** Cents per whole base token → quote atoms per lot (0.01 base), the program's price unit. */
export const perLot = (cents: bigint, quoteDecimals: number) => cents * 10n ** BigInt(quoteDecimals - 4);
