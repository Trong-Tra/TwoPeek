// Serves the finished site from out/, the way a host would: compressed, and
// with the parts that never change kept by the browser.
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";

const ROOT = fileURLToPath(new URL("../out", import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const SQUEEZE = new Set([".html", ".js", ".css", ".json", ".txt", ".svg"]);
const packed = new Map();

async function find(path) {
  for (const p of path.endsWith(sep) ? [join(path, "index.html")] : [path, `${path}.html`]) {
    const s = await stat(p).catch(() => null);
    if (s?.isFile()) return { file: p, changed: s.mtimeMs };
  }
  return null;
}

createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const path = normalize(join(ROOT, url));
    const hit = path === ROOT || path.startsWith(ROOT + sep) ? await find(path) : null;
    const { file, changed } = hit ?? { file: join(ROOT, "404.html"), changed: 0 };
    const type = extname(file);
    const head = {
      "content-type": TYPES[type] ?? "application/octet-stream",
      "cache-control": url.startsWith("/_next/static/") && hit ? "public, max-age=31536000, immutable" : "no-cache",
      vary: "accept-encoding",
    };
    if (SQUEEZE.has(type) && /\bbr\b/.test(req.headers["accept-encoding"] ?? "")) {
      const key = `${file}:${changed}`;
      if (!packed.has(key)) packed.set(key, brotliCompressSync(await readFile(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }));
      res.writeHead(hit ? 200 : 404, { ...head, "content-encoding": "br" }).end(packed.get(key));
      return;
    }
    res.writeHead(hit ? 200 : 404, head);
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(400).end();
  }
}).listen(PORT, () => console.log(`TwoPeek on http://localhost:${PORT}`));
