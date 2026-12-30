"use client";

// Real trading on devnet. The wallet connects and signs once ("approve
// once"); a key kept in this browser seals and opens every order after that,
// with no prompt. A wallet without test tokens gets them from the faucet, in
// the same pop-up. Orders run on the chain (lib/trade/order) and show in the
// market store like any other order of yours.
import { useSyncExternalStore } from "react";
import { address, createSolanaRpc, type Address, type KeyPairSigner } from "@solana/kit";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import type { Side } from "@/lib/clearing";
import { runOrder, type Progress, type TradeMarket } from "@/lib/trade/order";
import type { MyOrder, Receipt } from "@/lib/market/engine";
import { perLot, windowOf } from "@/lib/trade/program";
import { enableIxs, enabled, KEY_LOW, readiness, type Readiness } from "@/lib/trade/setup";
import { slotLeaders, type Chain } from "@/lib/trade/send";
import { connect, devnetWallets, disconnect, onWallets, tradingKey, walletSend } from "./wallet";
import { putRealOrder } from "./useMarket";

type ProgramFile = { markets: { pair: string; market: string; pool: string; base: string; quote: string; baseLot: string; leaderSpan: number; perLeader: number; revealLen: number; bond: string }[] };
type PoolsFile = { markets: { pair: string; base: { mint: string; decimals: number; symbol: string }; quote: { mint: string; decimals: number; symbol: string } }[] };

export type Need = { pair: string; side: Side; size: bigint; limit: bigint };
/** What the pop-up asks for. */
export type Setup = { tokens: boolean; approve: boolean };
export type Stage = "idle" | "faucet" | "wallet" | "checking";

type State = {
  wallets: Wallet[];
  wallet: Wallet | null;
  account: WalletAccount | null;
  ready: Readiness | null;
  /** The wallet list, or the set-up pop-up. */
  dialog: null | { kind: "wallets" } | { kind: "setup"; setup: Setup; need: Need };
  stage: Stage;
  error: string | null;
};

let state: State = { wallets: [], wallet: null, account: null, ready: null, dialog: null, stage: "idle", error: null };
const listeners = new Set<() => void>();
const put = (p: Partial<State>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};

let rpc: Chain | null = null;
const chain = () => (rpc ??= createSolanaRpc(`${location.origin}/api/rpc`) as Chain);

let markets: Promise<{ all: TradeMarket[]; mints: Address[]; decimals: Map<string, number> }> | null = null;
function loadMarkets() {
  markets ??= Promise.all([fetch("/data/program.devnet.json").then((r) => r.json() as Promise<ProgramFile>), fetch("/data/pools.devnet.json").then((r) => r.json() as Promise<PoolsFile>)]).then(([prog, pools]) => {
    const decimals = new Map<string, number>();
    for (const p of pools.markets) for (const t of [p.base, p.quote]) decimals.set(t.mint, t.decimals);
    const all = prog.markets.map((m) => ({
      pair: m.pair,
      market: address(m.market),
      pool: address(m.pool),
      base: address(m.base),
      quote: address(m.quote),
      baseLot: BigInt(m.baseLot),
      schedule: { leaderSpan: BigInt(m.leaderSpan), perLeader: BigInt(m.perLeader), revealLen: BigInt(m.revealLen) },
      bond: BigInt(m.bond),
    }));
    return { all, mints: [...decimals.keys()].map((k) => address(k)), decimals };
  });
  return markets;
}


/** What an order takes from the wallet when it opens, in the token's atoms. */
async function cost(n: Need) {
  const { all, decimals } = await loadMarkets();
  const m = all.find((x) => x.pair === n.pair);
  if (!m) throw new Error(`${n.pair} isn't on devnet`);
  const qd = decimals.get(m.quote) ?? 6;
  return n.side === "buy" ? { m, mint: m.quote, atoms: n.size * perLot(n.limit, qd), qd } : { m, mint: m.base, atoms: n.size * m.baseLot, qd };
}

let key: KeyPairSigner | null = null;
const SAVED = "twopeek.wallet";

async function check(): Promise<Readiness | null> {
  if (!state.account) return null;
  key ??= await tradingKey(state.account.address);
  const { mints } = await loadMarkets();
  const r = await readiness(chain(), address(state.account.address), key.address, mints);
  put({ ready: r });
  return r;
}

let started = false;
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const list = () => put({ wallets: devnetWallets() });
  list();
  onWallets(list);
  // Back to the wallet used last time, without a prompt where the wallet allows it.
  const name = localStorage.getItem(SAVED);
  const tryAgain = () => {
    const w = devnetWallets().find((x) => x.name === name);
    if (w && !state.account) void pick(w, true).catch(() => {});
  };
  if (name) {
    tryAgain();
    onWallets(tryAgain);
  }
}

async function pick(w: Wallet, silent = false) {
  const account = await connect(w, silent);
  if (!account) return;
  key = null;
  put({ wallet: w, account, ready: null, error: null });
  localStorage.setItem(SAVED, w.name);
  await check().catch(() => {});
}

export async function chooseWallet(w: Wallet) {
  try {
    await pick(w);
    const next = afterConnect;
    afterConnect = null;
    put({ dialog: null });
    next?.();
  } catch (e) {
    put({ error: e instanceof Error ? e.message : String(e) });
  }
}

export async function leaveWallet() {
  if (state.wallet) await disconnect(state.wallet);
  localStorage.removeItem(SAVED);
  key = null;
  put({ wallet: null, account: null, ready: null });
}

let afterConnect: (() => void) | null = null;
let afterSetup: ((ok: boolean) => void) | null = null;

export function openWallets() {
  put({ dialog: { kind: "wallets" }, error: null });
}

export function closeDialog() {
  put({ dialog: null, error: null, stage: "idle" });
  afterConnect = null;
  afterSetup?.(false);
  afterSetup = null;
}

/**
 * Before an order: a wallet, test tokens enough for it and trading enabled.
 * Resolves true once all are there, after whatever pop-ups it takes; false if
 * the person closes one.
 */
export function readyFor(n: Need): Promise<boolean> {
  return new Promise((done) => {
    const go = async () => {
      try {
        put({ stage: "checking", error: null });
        const r = await check();
        const c = await cost(n);
        if (!r || !key) return done(false);
        const short = (r.holdings.get(c.mint)?.amount ?? 0n) < c.atoms;
        const setup = { tokens: short, approve: !enabled(r) };
        if (!setup.tokens && !setup.approve) {
          // Bonds and fees: topped up quietly if the key runs low.
          if (r.keySol < KEY_LOW) await faucet();
          put({ stage: "idle" });
          return done(true);
        }
        afterSetup = done;
        put({ stage: "idle", dialog: { kind: "setup", setup, need: n } });
      } catch (e) {
        put({ stage: "idle", error: e instanceof Error ? e.message : String(e) });
        done(false);
      }
    };
    if (state.account) void go();
    else {
      afterConnect = () => void go();
      openWallets();
    }
  });
}

async function faucet() {
  if (!state.account || !key) return;
  const r = await fetch("/api/faucet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ owner: state.account.address, key: key.address }) });
  const body = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(body.error ?? `The faucet answered ${r.status}`);
}

/** The pop-up's one button: test tokens if needed, then the wallet's one signature. */
export async function finishSetup() {
  const d = state.dialog;
  if (d?.kind !== "setup" || !state.account || !state.wallet) return;
  try {
    key ??= await tradingKey(state.account.address);
    let r = state.ready;
    // Tokens, and the SOL the approval's fee and the key's bonds need.
    if (d.setup.tokens || !r || r.walletSol < 5_000_000n || r.keySol < KEY_LOW) {
      put({ stage: "faucet", error: null });
      await faucet();
      r = await check();
    }
    if (r && !enabled(r)) {
      put({ stage: "wallet", error: null });
      await walletSend(chain(), state.wallet, state.account, await enableIxs(address(state.account.address), key.address, r));
      r = await check();
    }
    const c = await cost(d.need);
    if (!r || !enabled(r) || (r.holdings.get(c.mint)?.amount ?? 0n) < c.atoms) throw new Error("Not set up yet. Try once more.");
    put({ stage: "idle", dialog: null });
    afterSetup?.(true);
    afterSetup = null;
  } catch (e) {
    const msg = e instanceof Error ? e.message.split("\n")[0] : String(e);
    put({ stage: "idle", error: /reject|denied|cancel/i.test(msg) ? "You didn’t approve it in your wallet." : msg });
  }
}

let n = 0;

/**
 * Seals the order on devnet and follows it to the end. Its id at once; the
 * market store has it from "sealed" on.
 */
export async function placeOrder(nd: Need, onSealed: (id: string) => void): Promise<string> {
  if (!state.account || !key) throw new Error("No wallet");
  const c = await cost(nd);
  const id = `real${++n}`;
  const owner = address(state.account.address);
  const sched = c.m.schedule;
  const until = (b: bigint) => windowOf(b, sched).revealEnd;
  const cents = (perLotAtoms: bigint) => perLotAtoms / 10n ** BigInt(c.qd - 4);
  // The order as the page shows it; each step changes some of it and puts it again.
  let o: MyOrder = { id, side: nd.side, size: nd.size, limit: nd.limit, hash: "", batch: 0n, status: "sealed", rolls: 0, fill: 0n, price: null, time: null, real: true };
  let receipt: Receipt | null = null;
  const put = (patch: Partial<MyOrder>) => {
    o = { ...o, ...patch, ...(receipt ? { receipt } : {}) };
    putRealOrder(nd.pair, o);
  };
  /** The batch's window and who led each of its slots, looked up once per batch. */
  const lookUp = (batch: bigint) => {
    const w = windowOf(batch, sched);
    receipt = { commitStart: w.commitStart, commitEnd: w.commitEnd, revealEnd: w.revealEnd, leaders: [], legs: receipt?.legs ?? [], batchLots: 0n, batchPrice: null, orcaLots: 0n };
    void slotLeaders(chain(), w.commitStart, Number(w.commitEnd - w.commitStart))
      .then((leaders) => {
        if (receipt && receipt.commitStart === w.commitStart) {
          receipt = { ...receipt, leaders };
          put({});
        }
      })
      .catch(() => {});
  };
  let told = false;
  const show = (p: Progress) => {
    if (p.step === "sealed") {
      lookUp(p.batch);
      put({ batch: p.batch, until: until(p.batch), status: "sealed" });
      if (!told) onSealed(id);
      told = true;
    } else if (p.step === "rolled") put({ status: "sealed", rolls: o.rolls + 1 });
    else if (p.step === "opened") put({ status: "revealed" });
    else if (p.step === "leg") {
      if (receipt) receipt = { ...receipt, legs: [...receipt.legs, p.leg] };
      put({});
    } else if (p.step === "done") {
      if (receipt) receipt = { ...receipt, batchLots: p.batchLots, batchPrice: p.batchPrice > 0n ? cents(p.batchPrice) : null, orcaLots: p.lots - p.batchLots };
      // The average price paid across the batch and Orca, in cents per whole token.
      const price = p.lots > 0n ? p.quote / p.lots / 10n ** BigInt(c.qd - 4) : null;
      put({ status: p.lots > 0n ? "filled" : "unfilled", fill: p.lots, price, time: Date.now() });
      void check().catch(() => {});
    } else if (p.step === "failed") {
      put({ status: "failed", note: p.why, until: o.batch ? until(o.batch) : undefined });
      if (!told) onSealed(id);
      told = true;
    }
  };
  void runOrder(chain(), key, owner, c.m, { side: nd.side, size: nd.size, limit: perLot(nd.limit, c.qd) }, show);
  return id;
}

const subscribe = (fn: () => void) => {
  start();
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const SERVER: State = state;

export function useTrade(): State {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER,
  );
}

/** The wallet's holding of `mint`, in atoms, if known. */
export const holdingOf = (s: State, mint: string) => s.ready?.holdings.get(mint)?.amount ?? null;
