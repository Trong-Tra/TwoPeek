#!/usr/bin/env node
// Trades on /app the way a person would, on devnet, with a brand-new wallet:
// click Seal, pick the wallet, take the test tokens and approve in the pop-up,
// confirm, and wait for the order to end. The wallet is a Wallet Standard
// wallet registered in the page; it signs here, in Node, with a fresh key, so
// every transaction is real and the app runs as it would with Phantom.
//
//   node scripts/trade-e2e.mjs [url=http://localhost:3217/app?net=devnet] [out=dir]
import { chromium } from "playwright";
import { createKeyPairFromBytes, getAddressFromPublicKey, getTransactionDecoder, getTransactionEncoder, signTransaction } from "@solana/kit";

const [url = "http://localhost:3217/app?net=devnet", out = "/tmp"] = process.argv.slice(2);
const SIDE = process.env.SIDE ?? "buy";

const k = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const secret = new Uint8Array(await crypto.subtle.exportKey("pkcs8", k.privateKey)).slice(-32);
const pub = new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey));
const pair = await createKeyPairFromBytes(new Uint8Array([...secret, ...pub]));
const owner = await getAddressFromPublicKey(pair.publicKey);
console.log(`wallet ${owner}`);

let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
} catch {
  browser = await chromium.launch();
}
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const t0 = Date.now();
const at = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
page.on("pageerror", (e) => console.log(`pageerror: ${e.message}`));
page.on("console", (m) => (m.type() === "error" || m.text().startsWith("[twopeek]")) && console.log(`${at()} ${m.text()}`));

let signed = 0;
await page.exposeFunction("__twopeekSign", async (b64) => {
  const tx = getTransactionDecoder().decode(Buffer.from(b64, "base64"));
  const s = await signTransaction([pair], tx);
  signed++;
  console.log(`${at()} wallet signed transaction ${signed}`);
  return Buffer.from(getTransactionEncoder().encode(s)).toString("base64");
});
await page.addInitScript(
  ({ address, pub }) => {
    const b64e = (b) => btoa(String.fromCharCode(...b));
    const b64d = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const account = { address, publicKey: new Uint8Array(pub), chains: ["solana:devnet"], features: ["solana:signTransaction"], label: "Test" };
    const wallet = {
      version: "1.0.0",
      name: "Test Wallet",
      icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxIDEnPjxyZWN0IHdpZHRoPScxJyBoZWlnaHQ9JzEnIGZpbGw9JyMxMTEnLz48L3N2Zz4=",
      chains: ["solana:devnet"],
      accounts: [],
      features: {
        "standard:connect": {
          version: "1.0.0",
          connect: async () => {
            wallet.accounts = [account];
            return { accounts: [account] };
          },
        },
        "standard:events": { version: "1.0.0", on: () => () => {} },
        "solana:signTransaction": {
          version: "1.0.0",
          supportedTransactionVersions: ["legacy", 0],
          signTransaction: async (...inputs) => Promise.all(inputs.map(async (i) => ({ signedTransaction: b64d(await window.__twopeekSign(b64e(i.transaction))) }))),
        },
      },
    };
    const cb = ({ register }) => register(wallet);
    window.addEventListener("wallet-standard:app-ready", (e) => cb(e.detail));
    window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: cb }));
  },
  { address: owner, pub: [...pub] },
);

await page.goto(url, { waitUntil: "networkidle" });
const form = page.getByRole("form", { name: "Seal a swap" });
if (SIDE === "sell") await form.getByRole("radio", { name: /sell/i }).click().catch(() => {});
const seal = form.getByRole("button", { name: /^Seal (buy|sell) order$/ });
await seal.waitFor({ timeout: 60_000 });
await seal.click();
console.log(`${at()} clicked Seal`);
await page.getByRole("button", { name: "Test Wallet" }).click();
console.log(`${at()} picked the wallet`);
const setup = page.getByRole("dialog");
await setup.getByRole("checkbox", { name: "My wallet is on devnet" }).waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/trade-devnet.png` });
await setup.getByRole("checkbox", { name: "My wallet is on devnet" }).check();
await setup.getByRole("button", { name: /Get tokens and approve/ }).click();
await page.screenshot({ path: `${out}/trade-setup.png` });
console.log(`${at()} asked for tokens and approval`);
await setup.waitFor({ state: "hidden", timeout: 90_000 });
console.log(`${at()} set up`);
await form.getByRole("button", { name: "Confirm and seal" }).click();
console.log(`${at()} confirmed`);
const ends = /^(Filled|Not filled|Didn’t go through)/;
await form.getByText("Sealed", { exact: true }).waitFor({ timeout: 60_000 }).then(
  () => console.log(`${at()} sealed`),
  () => {},
);
await page.screenshot({ path: `${out}/trade-sealed.png` });
await form.getByText(ends).first().waitFor({ timeout: 120_000 });
const end = await form.getByText(ends).first().textContent();
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/trade-done.png` });
const said = await form.locator("[aria-live]").textContent();
console.log(`${at()} ${end}: ${said}`);
await browser.close();
if (!/^Filled/.test(end ?? "")) process.exit(1);
