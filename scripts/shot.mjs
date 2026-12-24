#!/usr/bin/env node
// Screenshot a page: scripts/shot.mjs <url> <out.png> [width=1440] [height=900] [waitMs=1500]
// Uses installed Chrome when present, else Playwright's bundled Chromium.
// RENDERER=canvas hides WebGPU so the host falls back to Canvas 2D.
// HEADED=1 opens a visible window: headless Chromium on macOS loses the WebGPU
// device, so check the WebGPU renderer headed and Canvas 2D headless.
import { chromium } from 'playwright'

const [url, out, w = '1440', h = '900', wait = '1500'] = process.argv.slice(2)
if (!url || !out) {
  console.error('usage: scripts/shot.mjs <url> <out.png> [width] [height] [waitMs]')
  process.exit(2)
}
const args = ['--enable-unsafe-webgpu']
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args, headless: process.env.HEADED !== '1' })
} catch {
  browser = await chromium.launch({ args, headless: process.env.HEADED !== '1' })
}
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 2 })
if (process.env.RENDERER === 'canvas') {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'gpu', { value: undefined }) })
}
const logs = []
page.on('console', m => logs.push(`${m.type()}: ${m.text()}`))
page.on('pageerror', e => logs.push(`pageerror: ${e.message}`))
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(Number(wait))
await page.screenshot({ path: out })
const err = await page.locator('#error').textContent().catch(() => '')
await browser.close()
for (const l of logs) console.log(l)
if (err) { console.error(`page error: ${err}`); process.exit(1) }
console.log(`shot: ${out}`)
