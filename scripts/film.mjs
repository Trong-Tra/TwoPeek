// Capture the scroll film: a frame at each progress point, and optionally a video.
// node scripts/film.mjs <url> <outdir> [w h] [--video]   (HEADED=1 for the real GPU)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const video = args.includes("--video");
const [url, out, w = "1440", h = "900"] = args.filter((a) => a !== "--video");
const size = { width: Number(w), height: Number(h) };
mkdirSync(out, { recursive: true });
const browser = await chromium
  .launch({ channel: "chrome", headless: process.env.HEADED !== "1" })
  .catch(() => chromium.launch({ headless: process.env.HEADED !== "1" }));
const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: video ? 1 : 2, ...(video ? { recordVideo: { dir: out, size } } : {}) });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const scrollTo = (p) =>
  page.evaluate((p) => window.scrollTo(0, p * (document.documentElement.scrollHeight - innerHeight)), p);
if (video) {
  // Glide through the whole film in ~40 s.
  for (let i = 0; i <= 400; i++) {
    await scrollTo(i / 400);
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(2000);
} else {
  const points = (process.env.POINTS ?? "0.02,0.1,0.19,0.3,0.36,0.45,0.5,0.58,0.68,0.78,0.84,0.95").split(",").map(Number);
  for (const p of points) {
    await scrollTo(p);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${out}/p${String(Math.round(p * 1000)).padStart(4, "0")}.png` });
  }
}
await ctx.close();
await browser.close();
if (errors.length) console.log("page errors:\n" + [...new Set(errors)].join("\n"));
console.log("film: captured", out);
