// Wallets through the Wallet Standard: whichever the browser has (Phantom,
// Solflare, Backpack…) that can sign Solana transactions. The wallet signs
// once, to enable trading; the trading key signs every order after that.
import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import { StandardConnect, StandardDisconnect, type StandardConnectFeature, type StandardDisconnectFeature } from "@wallet-standard/features";
import { SolanaSignTransaction, type SolanaSignTransactionFeature } from "@solana/wallet-standard-features";
import {
  appendTransactionMessageInstructions,
  compileTransaction,
  createKeyPairSignerFromBytes,
  createNoopSigner,
  createTransactionMessage,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Base64EncodedWireTransaction,
  type Instruction,
  type KeyPairSigner,
} from "@solana/kit";
import { blockhash, land, type Chain } from "@/lib/trade/send";

export const DEVNET_CHAIN = "solana:devnet";

/** Wallets that can sign on devnet. */
export function devnetWallets(): Wallet[] {
  return getWallets()
    .get()
    .filter((w) => SolanaSignTransaction in w.features && StandardConnect in w.features && w.chains.some((c) => c === DEVNET_CHAIN || c.startsWith("solana:")));
}

/** Calls `fn` whenever a wallet appears or goes. */
export function onWallets(fn: () => void): () => void {
  const w = getWallets();
  const a = w.on("register", fn);
  const b = w.on("unregister", fn);
  return () => {
    a();
    b();
  };
}

export async function connect(w: Wallet, silent = false): Promise<WalletAccount | null> {
  const f = (w.features as StandardConnectFeature)[StandardConnect];
  const { accounts } = await f.connect(silent ? { silent: true } : undefined);
  return accounts[0] ?? w.accounts[0] ?? null;
}

export async function disconnect(w: Wallet) {
  const f = (w.features as Partial<StandardDisconnectFeature>)[StandardDisconnect];
  await f?.disconnect().catch(() => {});
}

const b64 = (b: Uint8Array) => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};

/** The wallet signs `ixs`, paying the fee, and the transaction is sent and confirmed. */
export async function walletSend(rpc: Chain, w: Wallet, account: WalletAccount, ixs: Instruction[]): Promise<bigint> {
  const payer = createNoopSigner(account.address as Address);
  const bh = await blockhash(rpc);
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  );
  const tx = compileTransaction(msg);
  const bytes = new Uint8Array(getTransactionEncoder().encode(tx));
  const f = (w.features as SolanaSignTransactionFeature)[SolanaSignTransaction];
  const [out] = await f.signTransaction({ account, transaction: bytes, chain: DEVNET_CHAIN });
  const signed = out.signedTransaction;
  // The first signature is the fee payer's: the transaction's id.
  const sig = bs58(signed.subarray(1, 65));
  return land(rpc, { sig: sig as never, wire: b64(signed) as Base64EncodedWireTransaction });
}

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function bs58(b: Uint8Array): string {
  let n = 0n;
  for (const x of b) n = n * 256n + BigInt(x);
  let s = "";
  while (n > 0n) {
    s = ALPHABET[Number(n % 58n)] + s;
    n /= 58n;
  }
  for (const x of b) {
    if (x !== 0) break;
    s = "1" + s;
  }
  return s;
}

/**
 * The trading key for `owner`, made here once and kept in this browser.
 * It may seal and open the owner's orders (never move tokens anywhere but into
 * a batch and back to the owner); devnet only.
 */
export async function tradingKey(owner: string): Promise<KeyPairSigner> {
  const slot = `twopeek.key.devnet.${owner}`;
  const kept = localStorage.getItem(slot);
  if (kept) return createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(kept) as number[]));
  const k = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const secret = new Uint8Array(await crypto.subtle.exportKey("pkcs8", k.privateKey)).slice(-32);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey));
  const bytes = [...secret, ...pub];
  localStorage.setItem(slot, JSON.stringify(bytes));
  return createKeyPairSignerFromBytes(new Uint8Array(bytes));
}
