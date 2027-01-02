// Draws the wallet icons of TwoPeek's devnet test tokens, and the metadata
// JSON a wallet reads for each: public/tokens/<symbol>.png and .json. Each
// coin is the token's colour from lib/palette.ts with its ticker and our
// keyhole, not the real token's logo: these are test tokens worth nothing.
// The files are committed; rerun only to change them.
//
//   node scripts/token-icons.mjs [site]      (site: https://twopeek.vercel.app)
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const SITE = process.argv[2] ?? "https://twopeek.vercel.app";
const OUT = "public/tokens";
const TOKENS = [
  { symbol: "tSOL", name: "TwoPeek Test SOL", metal: ["#9945ff", "#14f195"] },
  { symbol: "tUSDC", name: "TwoPeek Test USDC", metal: ["#4a4a4f", "#1c1c1e"] },
  { symbol: "tBTC", name: "TwoPeek Test BTC", metal: ["#ffc04d", "#e08a00"] },
  { symbol: "tETH", name: "TwoPeek Test ETH", metal: ["#8aa2ff", "#4a63d6"] },
];

/** The TwoPeek keyhole: the logo's two halves, parted a little. */
const KEYHOLE = `
  <path d="M100 32 A44 44 0 0 0 81.7 116 L64 170 L100 170 Z" transform="translate(-4 0)"/>
  <path d="M100 32 A44 44 0 0 1 118.3 116 L136 170 L100 170 Z" transform="translate(4 0)"/>`;

const svg = ({ symbol, metal }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="m" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${metal[0]}"/><stop offset="1" stop-color="${metal[1]}"/>
    </linearGradient>
  </defs>
  <circle cx="256" cy="256" r="248" fill="url(#m)"/>
  <circle cx="256" cy="256" r="222" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="6"/>
  <g fill="#fff" transform="translate(256 178) scale(0.95) translate(-100 -101)">${KEYHOLE}</g>
  <text x="256" y="372" text-anchor="middle" fill="#fff" font-family="'Host Grotesk', sans-serif" font-weight="600"
    font-size="${symbol.length > 4 ? 92 : 108}" letter-spacing="-3">${symbol}</text>
</svg>`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
for (const t of TOKENS) {
  await page.setContent(
    `<html><head><link href="https://fonts.googleapis.com/css2?family=Host+Grotesk:wght@600&display=block" rel="stylesheet">
     <style>html,body{margin:0;background:transparent}</style></head><body>${svg(t)}</body></html>`,
  );
  await page.evaluate(() => document.fonts.ready);
  const file = t.symbol.toLowerCase();
  await page.locator("svg").screenshot({ path: `${OUT}/${file}.png`, omitBackground: true });
  const meta = {
    name: t.name,
    symbol: t.symbol,
    description: `A test token for TwoPeek on Solana devnet. Free from the faucet at ${SITE}/app; worth nothing.`,
    image: `${SITE}/tokens/${file}.png`,
    external_url: `${SITE}/app`,
    properties: { files: [{ uri: `${SITE}/tokens/${file}.png`, type: "image/png" }], category: "image" },
  };
  writeFileSync(`${OUT}/${file}.json`, JSON.stringify(meta, null, 2) + "\n");
  console.log(`${OUT}/${file}.png, .json`);
}
await browser.close();
