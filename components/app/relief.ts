// The arithmetic of a coin's two faces: from drawings of the mark and the
// letters to heights, and from heights to slopes, colours and a solid mark.
// Runs in a worker (`press.ts`): it goes over two million points per coin.
import { rng } from "@/lib/rng";

/** A face is this many points across: enough for the letters when a coin is shown large. */
export const N = 1024;
/** Height of the field, where the mark stands, and of the mark above it, for a coin of radius 1. */
export const FIELD = 0.066;
const RAISED = 0.055;
/** Where the letters run. */
export const RING = 0.752;
/** How far the raised mark goes from the metal towards its own colour. */
const MARK_LIFT = 0.42;
/** The face catches light as if it swelled this much towards the middle, so a soft shine rolls over it. */
const DOME = 0.36;

export type Rgb = [number, number, number];
/** RGBA pixels, `N` by `N`; only what is drawn matters. */
export type Drawing = { mark: ArrayBufferLike; type: ArrayBufferLike };
export type Job = {
  id: number;
  front: Drawing;
  /** Our own face, the same on every coin: sent with the first one. */
  back?: Drawing;
  /** Sets the token's engraved pattern apart. */
  seed: number;
  /** Top left to bottom right. */
  metal: [Rgb, Rgb];
  mark: Rgb;
  steel: Rgb;
  ink: Rgb;
};
export type Pressed = {
  id: number;
  relief: Uint8Array<ArrayBuffer>;
  colour: Uint8Array<ArrayBuffer>;
  position: Float32Array<ArrayBuffer>;
  uv: Float32Array<ArrayBuffer>;
  normal: Float32Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
};

/** Mean over a (2r+1)² window, twice: close to a Gaussian. Goes row by row both ways, which the memory likes. */
function blur(src: Float32Array, r: number) {
  const k = 1 / (2 * r + 1);
  const mid = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const sum = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) {
    const from = pass ? out : src;
    for (let o = 0; o < from.length; o += N) {
      let run = from[o] * (r + 1);
      for (let i = 1; i <= r; i++) run += from[o + i];
      for (let i = 0; i < N; i++) {
        mid[o + i] = run * k;
        run += from[o + Math.min(N - 1, i + r + 1)] - from[o + Math.max(0, i - r)];
      }
    }
    for (let i = 0; i < N; i++) sum[i] = mid[i] * (r + 1);
    for (let y = 1; y <= r; y++) for (let i = 0; i < N; i++) sum[i] += mid[y * N + i];
    for (let y = 0; y < N; y++) {
      const o = y * N;
      const next = Math.min(N - 1, y + r + 1) * N;
      const last = Math.max(0, y - r) * N;
      for (let i = 0; i < N; i++) {
        out[o + i] = sum[i] * k;
        sum[i] += mid[next + i] - mid[last + i];
      }
    }
  }
  return out;
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One face: the height of its mark alone, 0 to 1, and of everything, in pixels, with how low or high each point lies among its neighbours. */
type Face = { mark: Float32Array; all: Float32Array; low: Float32Array; high: Float32Array };

const read = (b: ArrayBufferLike) => {
  const px = new Uint8Array(b);
  const on = new Float32Array(N * N);
  for (let i = 0; i < on.length; i++) on[i] = px[i * 4 + 3] / 255;
  return on;
};
/** From a softened drawing to a shape with rounded shoulders. */
const round = (v: number) => (v <= 0.5 ? 0 : Math.sin((Math.PI / 2) * (2 * v - 1)));

function shape(d: Drawing, seed: number): Face {
  const drawn = read(d.mark);
  const mark = blur(drawn, 5).map(round);
  const type = blur(read(d.type), 1).map(round);
  const around = blur(drawn, 15);
  const roll = rng(seed + 5);
  const grain = blur(new Float32Array(N * N).map(() => roll()), 1);
  const all = new Float32Array(N * N);
  const half = N / 2;
  // Each token has its own number of waves, and its own swell.
  const petals = 7 + (seed % 8);
  const swell = 0.035 + (seed % 5) * 0.008;
  const line = (r: number, at: number) => (Math.abs(r - at) > 0.02 ? 0 : Math.exp(-(((r - at) / 0.006) ** 2)));
  const cut = (at: number) => smooth(0.35, 0.95, Math.cos((at * Math.PI * 2) / 0.036));
  const step = (Math.PI * 2) / 84;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const u = (x - half) / half;
      const v = (y - half) / half;
      const r = Math.hypot(u, v);
      if (r > 1.01) continue;
      let h = 0.0012 * grain[i] + 0.02 * type[i] + 0.008 * (line(r, 0.815) + line(r, 0.682));
      // Beads inside the rim.
      if (r > 0.82 && r < 0.88) {
        const t = Math.atan2(v, u);
        const q = Math.hypot((t - Math.round(t / step) * step) * 0.852, r - 0.852) / 0.022;
        if (q < 1) h += 0.02 * Math.sqrt(1 - q * q);
      }
      // Two families of engraved waves crossing, cut away around the mark, which stands on a low step of its own.
      const plinth = smooth(0.03, 0.1, around[i]);
      if (r < 0.675 && plinth < 1) {
        const wave = swell * Math.cos(petals * Math.atan2(v, u)) * smooth(0, 0.5, r);
        h -= 0.0065 * smooth(0.675, 0.66, r) * (1 - plinth) * Math.max(cut(r + wave), cut(r - wave));
      }
      all[i] = (h + 0.012 * plinth + RAISED * mark[i]) * half;
    }
  }
  const near = blur(all, 7);
  const wide = blur(all, 22);
  return {
    mark, all,
    low: near.map((n, i) => Math.min(1, Math.max(0, (n - all[i]) / 5) + Math.max(0, (wide[i] - all[i]) / 22))),
    high: near.map((n, i) => Math.min(1, Math.max(0, (all[i] - n) / 9))),
  };
}

/** The marks of both faces as solid metal, every point lifted off the field. Their slopes come from the relief. */
function solid(faces: Face[]) {
  const G = 256;
  const step = N / G;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  faces.forEach(({ mark }, back) => {
    const h = (i: number, j: number) => mark[Math.min(N - 1, j * step) * N + Math.min(N - 1, i * step)];
    const at = new Int32Array((G + 1) * (G + 1)).fill(-1);
    const point = (i: number, j: number) => {
      const key = j * (G + 1) + i;
      if (at[key] < 0) {
        at[key] = position.length / 3;
        const x = ((i * step + 0.5) / N) * 2 - 1;
        const y = 1 - ((j * step + 0.5) / N) * 2;
        // A touch under the field where it starts, so nothing flickers.
        const z = FIELD - 0.003 + RAISED * h(i, j);
        position.push(back ? -x : x, y, back ? -z : z);
        uv.push((back ? 0.75 : 0.25) + x / 4, 0.5 + y / 2);
      }
      return at[key];
    };
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        if (!(h(i, j) || h(i + 1, j) || h(i, j + 1) || h(i + 1, j + 1))) continue;
        const [a, b, c, d] = [point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)];
        index.push(a, b, c, a, c, d);
      }
    }
  });
  const normal = new Float32Array(position.length);
  for (let i = 2; i < normal.length; i += 3) normal[i] = Math.sign(position[i]);
  return { position: new Float32Array(position), uv: new Float32Array(uv), normal, index: new Uint32Array(index) };
}

let ours: Face | undefined;

export function press(job: Job): Pressed {
  if (job.back) ours = shape(job.back, 12);
  const faces = [shape(job.front, job.seed), ours!];
  const relief = new Uint8Array(N * N * 8);
  const colour = new Uint8Array(N * N * 8);
  const half = N / 2;
  faces.forEach(({ all, mark, low, high }, k) => {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        // Rows run bottom up in a texture.
        const o = ((N - 1 - y) * 2 * N + k * N + x) * 4;
        const nx = (all[x ? i - 1 : i] - all[x < N - 1 ? i + 1 : i]) / 2 + (DOME * (x - half)) / half;
        const ny = (all[y < N - 1 ? i + N : i] - all[y ? i - N : i]) / 2 - (DOME * (y - half)) / half;
        const l = Math.hypot(nx, ny, 1);
        relief[o] = 127.5 + (127.5 * nx) / l;
        relief[o + 1] = 127.5 + (127.5 * ny) / l;
        relief[o + 2] = 127.5 + 127.5 / l;
        // Worn a little brighter on high edges, darker where it settles in the recesses.
        const across = Math.min(1, Math.max(0, ((x / N - 0.2) * 0.6 + (y / N - 0.15) * 0.7) / 0.85));
        for (let n = 0; n < 3; n++) {
          let v = job.metal[0][n] + (job.metal[1][n] - job.metal[0][n]) * across;
          // Pure colours are too clean for metal: a step down.
          v = v * 0.9 + 0.06 * job.ink[n] + 0.04 * job.steel[n];
          v += (job.mark[n] - v) * MARK_LIFT * mark[i];
          v += (255 - v) * 0.22 * high[i];
          v += (job.ink[n] - v) * 0.72 * low[i];
          colour[o + n] = v;
        }
        relief[o + 3] = colour[o + 3] = 255;
      }
    }
  });
  return { id: job.id, relief, colour, ...solid(faces) };
}
