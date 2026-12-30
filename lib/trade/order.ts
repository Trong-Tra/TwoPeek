// One order, sealed to claimed, as the browser runs it with the trading key:
// no wallet prompt after "Enable trading". Each step goes out the slot its
// window opens; the tokens move from the owner's wallet on its approval only
// when the order opens.
import { createNoopSigner, type Address, type KeyPairSigner } from "@solana/kit";
import { orderHash } from "../seal";
import {
  ataOf,
  BATCH_OPEN,
  BATCH_ROLLED,
  BATCH_SETTLED,
  batchOpeningFrom,
  batchPda,
  bytesOf,
  commitmentPda,
  computeLimit,
  decodeBatch,
  decodeCommitment,
  escrowPda,
  ix,
  MEMO,
  priorityFee,
  SLOT_HASHES,
  SYSTEM,
  TOKEN,
  traderPda,
  u64,
  u8,
  WHIRLPOOL,
  windowOf,
  type BatchAccount,
  type Schedule,
} from "./program";
import { accountData, blockhash, fire, land, prepare, slotNow, TxFailed, untilSlot, type Chain, type Signed } from "./send";

/** A market as public/data/program.<cluster>.json names it, with the pool's side. */
export type TradeMarket = {
  pair: string;
  market: Address;
  pool: Address;
  base: Address;
  quote: Address;
  baseLot: bigint;
  schedule: Schedule;
  bond: bigint;
};

export type Order = { side: "buy" | "sell"; size: bigint; limit: bigint };

/** Where an order is. `batch` changes if its batch rolls. */
export type Progress =
  | { step: "sealing" }
  | { step: "sealed"; batch: bigint; slot: bigint }
  | { step: "opened"; batch: bigint }
  | { step: "rolled"; batch: bigint }
  | { step: "settled"; batch: bigint }
  /** Lots filled in the batch and through Orca, and the quote atoms that changed hands for them. */
  | { step: "done"; batch: bigint; lots: bigint; quote: bigint; batchLots: bigint; batchPrice: bigint }
  | { step: "failed"; why: string }
  /** A transaction of yours that landed: for the receipt. */
  | { step: "leg"; leg: Leg };

/** One transaction on the order's way: what it did, its signature and the slot it landed in. */
export type Leg = { what: "seal" | "open" | "carry" | "settle" | "route" | "claim"; sig: string; slot: bigint };

const E = { NotCommitting: 6005, NotRevealing: 6006, BatchClosed: 6007, BatchRolls: 6009, AlreadyOpen: 6010, NotDone: 6014, NothingToRoute: 6021 };
/** Tries before giving up on sealing: each is a later batch, the same sealed order. */
const SEAL_TRIES = 5;
/** Slots before a window opens that a seal goes out: a little less than one takes to land (about 5 from a browser). */
const LEAD = 3n;
const log = (...a: unknown[]) => console.debug("[twopeek]", ...a);
const ROLLS = 3;

const code = (e: unknown) => (e instanceof TxFailed ? e.code : null);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runOrder(rpc: Chain, key: KeyPairSigner, owner: Address, m: TradeMarket, o: Order, on: (p: Progress) => void): Promise<void> {
  try {
    await run(rpc, key, owner, m, o, on);
  } catch (e) {
    on({ step: "failed", why: e instanceof Error ? e.message.split("\n")[0] : String(e) });
  }
}

async function run(rpc: Chain, key: KeyPairSigner, owner: Address, m: TradeMarket, o: Order, on: (p: Progress) => void) {
  const s = m.schedule;
  const side = o.side === "buy" ? 0 : 1;
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const hash = await orderHash(bytesOf(owner), bytesOf(m.market), o.side, o.size, o.limit, salt);
  const commitment = await commitmentPda(m.market, owner, hash);
  const trader = await traderPda(owner);
  const [ownerBase, ownerQuote, baseEscrow, quoteEscrow] = await Promise.all([ataOf(owner, m.base), ataOf(owner, m.quote), escrowPda(m.market, m.base), escrowPda(m.market, m.quote)]);
  on({ step: "sealing" });

  const revealIx = (batch: Address) =>
    ix(
      "reveal",
      { signer: key, owner, trader, market: m.market, owner_base: ownerBase, owner_quote: ownerQuote, base_escrow: baseEscrow, quote_escrow: quoteEscrow, batch, commitment, payer: key.address, slot_hashes: SLOT_HASHES, token_program: TOKEN },
      u8(side),
      u64(o.size),
      u64(o.limit),
      salt,
    );

  // Seal: the same order, signed for one batch at a time, with its reveal
  // signed beside it, so nothing is left to do when a window opens. A
  // transaction takes 3 to 5 slots to land, so each seal goes out 3 slots
  // before its window and lands inside it. The program keeps one order per
  // hash: a copy that lands late is refused, and a later batch's goes out.
  // However many go, the order is sealed once at most.
  let sealedIn: bigint | null = null;
  let ahead: { id: bigint; tx: Signed } | null = null;
  let revealing: Promise<void> | null = null;
  const sealSigs: Signed["sig"][] = [];
  for (let k = 0; k < SEAL_TRIES && sealedIn === null; k++) {
    const bh = await blockhash(rpc);
    // Room for signing before the send slot.
    const id = batchOpeningFrom((await slotNow(rpc)) + 2n + LEAD, s);
    const w = windowOf(id, s);
    const batch = await batchPda(m.market, id);
    const [tx, rv] = await Promise.all([
      prepare(rpc, key, [priorityFee(), ix("commit", { signer: key, owner, trader, market: m.market, batch, commitment, system_program: SYSTEM }, u64(id), hash)], bh),
      prepare(rpc, key, [priorityFee(), revealIx(batch)], bh),
    ]);
    sealSigs.push(tx.sig);
    const sentAt = await untilSlot(rpc, w.commitStart - LEAD, 100);
    log(`seal for batch ${id} sent at ${sentAt}, window ${w.commitStart}..${w.commitEnd}`);
    // Again each slot until the window opens; a copy sent later would land after it.
    await burst(rpc, tx, w.commitStart - LEAD, LEAD + 1n);
    // Its reveal goes out the slot this window closes, whether or not the seal
    // has shown up yet: waiting to see it would send the reveal late. Without
    // a sealed order there, the reveal is simply refused.
    revealing = burst(rpc, rv, w.commitEnd, 3n);
    // Watch for it until no copy could still land in the window.
    for (;;) {
      const d = await accountData(rpc, commitment, "processed").catch(() => null);
      if (d) {
        sealedIn = decodeCommitment(d).batch;
        ahead = sealedIn === id ? { id, tx: rv } : null;
        break;
      }
      const at = await slotNow(rpc).catch(() => null);
      if (at !== null && at > w.commitEnd) break;
      await sleep(100);
    }
    const st = (await rpc.getSignatureStatuses([tx.sig]).send().catch(() => null))?.value[0];
    log(`seal for batch ${id}: ${st ? `landed in ${st.slot}${st.err ? ", refused" : ""}` : "not seen yet"}`);
  }
  if (sealedIn === null) throw new Error("Devnet didn't take the order in time. Nothing moved; try again.");
  const sealLeg = await landedOf(rpc, sealSigs);
  if (sealLeg) on({ step: "leg", leg: { what: "seal", ...sealLeg } });
  on({ step: "sealed", batch: sealedIn, slot: await slotNow(rpc) });

  // Open it the slot the batch closes. A batch with a skipped leader rolls:
  // the order is carried, still sealed, into a later batch and opened there.
  let id = sealedIn;
  for (let roll = 0; ; roll++) {
    const w = windowOf(id, s);
    const batch = await batchPda(m.market, id);
    let reveal: Signed;
    const revealSigs: Signed["sig"][] = [];
    if (ahead?.id === id && roll === 0) {
      // Already on its way since the window closed.
      reveal = ahead.tx;
      await revealing;
    } else {
      reveal = await prepare(rpc, key, [priorityFee(), revealIx(batch)]);
      await burst(rpc, reveal, w.commitEnd, 3n);
    }
    revealSigs.push(reveal.sig);
    log(`reveal for batch ${id}, window ${w.commitEnd}..${w.revealEnd}`);
    let opened = false;
    for (let attempt = 0; attempt < 3 && !opened; attempt++) {
      try {
        await land(rpc, reveal, { poll: 250 });
        opened = true;
      } catch (e) {
        if (code(e) === E.BatchRolls) break;
        // Another copy of the reveal got there first: the order is open.
        if (code(e) === E.AlreadyOpen) {
          opened = true;
          break;
        }
        // Landed a moment early: sign again and send.
        const at = await slotNow(rpc);
        if (code(e) === E.NotRevealing && at < w.revealEnd) {
          reveal = await prepare(rpc, key, [priorityFee(), revealIx(batch)]);
          revealSigs.push(reveal.sig);
          continue;
        }
        if (code(e) === E.NotRevealing) throw new Error("The batch closed before your order could open. Your tokens never left your wallet; its 0.01 SOL bond goes to the batch.");
        throw e;
      }
    }
    if (opened) {
      const openLeg = await landedOf(rpc, revealSigs);
      if (openLeg) on({ step: "leg", leg: { what: "open", ...openLeg } });
      on({ step: "opened", batch: id });
      break;
    }
    if (roll >= ROLLS) throw new Error("The batch kept rolling. Your tokens never left your wallet.");
    // The batch rolls: settle marks it so, then carry the order on.
    await untilSlot(rpc, w.revealEnd);
    await settle(rpc, key, m, id);
    on({ step: "rolled", batch: id });
    const to = batchOpeningFrom((await slotNow(rpc)) + 2n, s);
    const carried = await sendLeg(rpc, key, [priorityFee(), ix("carry", { signer: key, owner, trader, market: m.market, from: batch, to: await batchPda(m.market, to), commitment, system_program: SYSTEM }, u64(to))]);
    on({ step: "leg", leg: { what: "carry", ...carried } });
    id = to;
    on({ step: "sealed", batch: id, slot: await slotNow(rpc) });
  }

  // Settle (anyone may; the first wins), route what the batch couldn't fill through Orca, claim.
  const w = windowOf(id, s);
  const batch = await batchPda(m.market, id);
  await untilSlot(rpc, w.revealEnd);
  let b = await settle(rpc, key, m, id, on);
  on({ step: "settled", batch: id });
  if (b.state === BATCH_SETTLED && b.routeBy !== 0n) {
    const routed = await route(rpc, key, m, b, batch, baseEscrow, quoteEscrow).catch((e) => {
      if (code(e) !== E.NothingToRoute) throw e;
      return null;
    });
    if (routed) on({ step: "leg", leg: { what: "route", ...routed } });
  }
  // The fill is settled now: show it, then claim it into the wallet.
  const c = decodeCommitment((await accountData(rpc, commitment))!);
  b = await readBatch(rpc, batch);
  const mine = b.state === BATCH_SETTLED ? b.orders[c.index] : undefined;
  const routedLots = mine ? mine.routedBase / m.baseLot : 0n;
  on({
    step: "done",
    batch: id,
    lots: (mine?.fill ?? 0n) + routedLots,
    quote: (mine ? mine.fill * b.price : 0n) + (mine?.routedQuote ?? 0n),
    batchLots: mine?.fill ?? 0n,
    batchPrice: b.price,
  });
  const claim = ix("claim", { market: m.market, batch, commitment, owner, payer: key.address, owner_base: ownerBase, owner_quote: ownerQuote, base_escrow: baseEscrow, quote_escrow: quoteEscrow, token_program: TOKEN });
  for (let i = 0; i < 3; i++) {
    try {
      const claimed = await sendLeg(rpc, key, [claim]);
      on({ step: "leg", leg: { what: "claim", ...claimed } });
      return;
    } catch {
      // Already claimed, or the chain was slow: look again.
      if (!(await accountData(rpc, commitment).catch(() => null))) return;
      await sleep(1000);
    }
  }
  log("claim didn't go through; it can be claimed later by anyone");
}

/** Signs and sends, waits for it, and returns where it landed. */
async function sendLeg(rpc: Chain, key: KeyPairSigner, ixs: Parameters<typeof prepare>[2]): Promise<{ sig: string; slot: bigint }> {
  const t = await prepare(rpc, key, ixs);
  return { sig: t.sig, slot: await land(rpc, t) };
}

/** Of these signatures, the one that landed without error, and its slot. */
async function landedOf(rpc: Chain, sigs: Signed["sig"][]): Promise<{ sig: string; slot: bigint } | null> {
  const v = (await rpc.getSignatureStatuses(sigs).send().catch(() => null))?.value ?? [];
  const i = v.findIndex((x) => x && !x.err);
  return i < 0 ? null : { sig: sigs[i], slot: v[i]!.slot };
}

/** Sends `tx` once a slot for `slots` slots from `from`: the same bytes, so it lands once. */
async function burst(rpc: Chain, tx: Signed, from: bigint, slots: bigint) {
  for (let i = 0n; i < slots; i++) {
    const at = await untilSlot(rpc, from + i, 80);
    if (at >= from + slots) return;
    fire(rpc, tx).catch(() => {});
  }
}

async function readBatch(rpc: Chain, batch: Address): Promise<BatchAccount> {
  const d = await accountData(rpc, batch);
  if (!d) throw new Error("batch not found");
  return decodeBatch(d);
}

/** Settles batch `id` unless someone already has; returns it as it stands. */
async function settle(rpc: Chain, key: KeyPairSigner, m: TradeMarket, id: bigint, on?: (p: Progress) => void): Promise<BatchAccount> {
  const batch = await batchPda(m.market, id);
  let b = await readBatch(rpc, batch);
  if (b.state === BATCH_OPEN) {
    const done = await sendLeg(rpc, key, [ix("settle", { settler: key, market: m.market, batch, slot_hashes: SLOT_HASHES })]).catch((e) => {
      if (code(e) !== E.BatchClosed) throw e;
      return null;
    });
    if (done) on?.({ step: "leg", leg: { what: "settle", ...done } });
    b = await readBatch(rpc, batch);
  }
  if (b.state !== BATCH_SETTLED && b.state !== BATCH_ROLLED) throw new Error("The batch didn't settle.");
  return b;
}

/** Swaps the part of the batch nobody matched through the market's Orca pool; the program leaves out orders Orca can't serve. */
async function route(rpc: Chain, key: KeyPairSigner, m: TradeMarket, b: BatchAccount, batch: Address, baseEscrow: Address, quoteEscrow: Address) {
  const [{ swapInstructions }, { WhirlpoolDeployment }] = await Promise.all([import("@orca-so/whirlpools"), import("@orca-so/whirlpools-client")]);
  const left = b.orders.filter((x) => x.side === b.longSide).reduce((t, x) => t + (x.size - x.fill), 0n);
  if (left === 0n) return null;
  const params = b.longSide === 0 ? { outputAmount: left * m.baseLot, mint: m.base } : { inputAmount: left * m.baseLot, mint: m.base };
  // Orca's SDK picks the tick arrays and oracle for this direction; the program checks them.
  const { instructions } = await swapInstructions(rpc, params, m.pool, { signer: createNoopSigner(m.market), whirlpoolDeployment: WhirlpoolDeployment.devnet } as never);
  const sw = instructions.find((i) => i.programAddress === WHIRLPOOL)!.accounts!;
  const at = (i: number) => sw[i].address;
  return sendLeg(rpc, key, [
    computeLimit(400_000),
    priorityFee(),
    ix("route_leftover", {
      payer: key,
      market: m.market,
      batch,
      base_escrow: baseEscrow,
      quote_escrow: quoteEscrow,
      pool: m.pool,
      token_mint_a: at(5),
      token_mint_b: at(6),
      token_vault_a: at(8),
      token_vault_b: at(10),
      tick_array_0: at(11),
      tick_array_1: at(12),
      tick_array_2: at(13),
      oracle: at(14),
      memo_program: MEMO,
      whirlpool_program: WHIRLPOOL,
      token_program: TOKEN,
    }),
  ]);
}
