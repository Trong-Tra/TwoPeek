// What a coin is made of: its shape, the mark struck into its faces, and the
// studio it is lit in. `coins.ts` moves them.
import {
  BufferGeometry, CanvasTexture, Color, DataTexture, EquirectangularReflectionMapping, Float32BufferAttribute, LatheGeometry, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, RGBAFormat, Scene, SRGBColorSpace, Vector2, type Texture, type WebGLRenderer,
} from "three";
import { palette, type Coin } from "@/lib/palette";
import { rng } from "@/lib/rng";

/** A colour part of the way from one to another. */
export const blend = (from: string, to: string, t: number) => `#${new Color(from).lerp(new Color(to), t).getHexString()}`;

/** How far the raised mark goes from the metal towards its own colour. */
const MARK_LIFT = 0.6;
/** The face catches light as if it swelled this much towards the middle, so a soft shine rolls over it. */
const DOME = 0.42;

/** Texture size: a coin's face is about 200 device pixels wide at most. */
const N = 512;
const C = N / 2;

/** Height of the field, where the mark stands, and of the mark above it. */
const FIELD = 0.066;
const RAISED = 0.062;

/** A coin of radius 1 facing +z: a flat field and a rounded raised rim. With `ridges`, a milled band runs round the edge between two smooth lips, so the outline stays a clean circle. */
export function coinShape(segments: number, ridges = 0): BufferGeometry {
  const rim = 0.115;
  const wall = 0.066;
  const side: [number, number][] = [[0, FIELD], [0.4, FIELD], [0.8, FIELD]];
  for (let i = 1; i <= 6; i++) side.push([0.8 + 0.06 * (i / 6), FIELD + ((rim - FIELD) * (1 - Math.cos((Math.PI * i) / 6))) / 2]);
  side.push([0.9, rim + 0.002]);
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI / 2) * (i / 8);
    side.push([0.935 + 0.065 * Math.sin(a), wall + (rim - wall) * Math.cos(a)]);
  }
  const band = side.length;
  side.push([1, 0.05], [0.992, 0.044], [0.992, 0]);
  // From the back face to the front, so the outside faces out.
  const row = [...side.map((p, i) => ({ p: [p[0], -p[1]], cut: i > band })), ...side.map((p, i) => ({ p, cut: i > band })).slice(0, -1).reverse()];
  const g = new LatheGeometry(row.map(({ p }) => new Vector2(p[0], p[1])), segments);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    uv.setXY(i, 0.5 + (Math.sign(p.getZ(i)) * x) / 2, 0.5 + y / 2);
    if (ridges && row[i % row.length].cut) {
      const k = 1 + 0.008 * (Math.cos(Math.atan2(y, x) * ridges) - 1);
      p.setXY(i, x * k, y * k);
    }
  }
  if (ridges) {
    g.computeVertexNormals();
    // The first and last columns are the same place: give them one normal, so no seam shows.
    const n = g.attributes.normal;
    for (let j = 0; j < row.length; j++) {
      const k = segments * row.length + j;
      const v = [n.getX(j) + n.getX(k), n.getY(j) + n.getY(k), n.getZ(j) + n.getZ(k)];
      const l = Math.hypot(...v) || 1;
      n.setXYZ(j, v[0] / l, v[1] / l, v[2] / l);
      n.setXYZ(k, v[0] / l, v[1] / l, v[2] / l);
    }
  }
  return g;
}

/** The mark as solid metal on both faces: every point of `height` lifted off the field. Its slopes come from the relief map. */
function emboss(height: Float32Array): BufferGeometry {
  const G = 256;
  const step = N / G;
  const h = (i: number, j: number) => height[Math.min(N - 1, j * step) * N + Math.min(N - 1, i * step)];
  const at = new Map<number, number>();
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const point = (i: number, j: number, back: boolean) => {
    const key = (j * (G + 1) + i) * 2 + (back ? 1 : 0);
    let n = at.get(key);
    if (n === undefined) {
      at.set(key, (n = pos.length / 3));
      const [u, v] = [(i * step + 0.5) / N, 1 - (j * step + 0.5) / N];
      // A touch under the field where it starts, so nothing flickers.
      const z = FIELD - 0.003 + RAISED * h(i, j);
      pos.push(back ? 1 - 2 * u : 2 * u - 1, 2 * v - 1, back ? -z : z);
      uv.push(u, v);
    }
    return n;
  };
  for (let j = 0; j < G; j++) {
    for (let i = 0; i < G; i++) {
      if (!(h(i, j) || h(i + 1, j) || h(i, j + 1) || h(i + 1, j + 1))) continue;
      for (const back of [false, true]) {
        const [a, b, c, d] = [point(i, j, back), point(i, j + 1, back), point(i + 1, j + 1, back), point(i + 1, j, back)];
        // Turned half round, the back face winds the same way seen from its own side.
        if (back) index.push(a, c, b, a, d, c);
        else index.push(a, b, c, a, c, d);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new Float32BufferAttribute(pos.map((z, i) => (i % 3 === 2 ? Math.sign(z) : 0)), 3));
  g.setIndex(index);
  return g;
}

/** The token's mark in white on `g`, about two thirds of the face wide. Tokens without a drawn one get their ticker. */
function drawMark(g: CanvasRenderingContext2D, name: string, font: string) {
  const poly = (...pts: number[][]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(C + x, C + y) : g.moveTo(C + x, C + y)));
    g.closePath();
    g.fill();
  };
  const write = (s: string, px: number, wide: number, weight = 700) => {
    let size = px;
    const set = () => {
      g.font = `${weight} ${size}px ${font}`;
      // A little air, so the shoulders of long names don't run together.
      g.letterSpacing = `${size * 0.035}px`;
    };
    set();
    const w = g.measureText(s).width;
    if (w > wide) {
      size *= wide / w;
      set();
    }
    const m = g.measureText(s);
    const [x, y] = [C + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, C + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2];
    g.fillText(s, x, y);
    // Stouter than type on a page: metal needs a flat top to catch light.
    g.lineWidth = size * 0.035;
    g.lineJoin = "round";
    g.strokeText(s, x, y);
  };
  g.fillStyle = g.strokeStyle = palette.page;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  if (name === "SOL") {
    const bar = (y: number, lean: number) => poly([-104 + lean, y - 24], [104 + lean, y - 24], [104 - lean, y + 24], [-104 - lean, y + 24]);
    bar(-72, 24);
    bar(0, -24);
    bar(72, 24);
  } else if (name === "USDC") {
    write("$", 190, 200);
    g.lineWidth = 24;
    for (const at of [0, Math.PI]) {
      g.beginPath();
      g.arc(C, C, 138, at - 1.12, at + 1.12);
      g.stroke();
    }
  } else if (name === "BTC") {
    write("B", 230, 240);
    for (const x of [-34, 14]) for (const y of [-110, 74]) g.fillRect(C + x, C + y, 22, 36);
  } else if (name === "ETH") {
    poly([0, -132], [80, 6], [0, 52], [-80, 6]);
    poly([-80, 32], [0, 78], [80, 32], [0, 140]);
  } else write(name, 200, 290);
}

/** Mean over a (2r+1)² window, twice: close to a Gaussian, without needing canvas filters. */
function blur(src: Float32Array, r: number) {
  let a: Float32Array = src;
  let b: Float32Array = new Float32Array(src.length);
  for (let pass = 0; pass < 4; pass++) {
    const across = pass % 2 === 0;
    const [dx, dy] = across ? [1, N] : [N, 1];
    for (let line = 0; line < N; line++) {
      const o = line * dy;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += a[o + Math.min(N - 1, Math.max(0, k)) * dx];
      for (let i = 0; i < N; i++) {
        b[o + i * dx] = sum / (2 * r + 1);
        sum += a[o + Math.min(N - 1, i + r + 1) * dx] - a[o + Math.max(0, i - r) * dx];
      }
    }
    [a, b] = [b, pass ? a : new Float32Array(src.length)];
  }
  return a;
}

export type Mark = {
  /** The mark, solid. */
  solid: BufferGeometry;
  relief: Texture;
  /** How much light reaches each point: less at the foot of the mark. */
  shade: Float32Array;
  /** 1 on top of the mark, 0 on the field. */
  height: Float32Array;
};

const finishTexture = (t: Texture) => {
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

/** The mark struck up out of the coin, with rounded shoulders, on a fine-grained matte field. */
export function strike(name: string, font: string): Mark {
  const mask = document.createElement("canvas");
  mask.width = mask.height = N;
  const g = mask.getContext("2d", { willReadFrequently: true })!;
  g.translate(C, C);
  g.scale(1.16, 1.16);
  g.translate(-C, -C);
  drawMark(g, name, font);
  const px = g.getImageData(0, 0, N, N).data;
  const on = new Float32Array(N * N);
  for (let i = 0; i < on.length; i++) on[i] = px[i * 4 + 3] / 255;
  // Rises from the edge of the drawing inwards, then levels off.
  const height = blur(on, 3).map((v) => Math.sin((Math.PI / 2) * Math.max(0, 2 * v - 1)));
  const near = blur(on, 9);
  const roll = rng(11);
  const grain = blur(new Float32Array(N * N).map(() => roll()), 1);
  const normal = new Uint8Array(N * N * 4);
  const shade = new Float32Array(N * N);
  const tall = (RAISED * N) / 2;
  const at = (x: number, y: number) => {
    const i = Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x));
    return tall * height[i] + 0.3 * grain[i];
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const nx = (at(x - 1, y) - at(x + 1, y)) / 2 + (DOME * (x - C)) / C;
      const ny = (at(x, y + 1) - at(x, y - 1)) / 2 - (DOME * (y - C)) / C;
      const l = Math.hypot(nx, ny, 1);
      // Rows run bottom up in a texture.
      const o = ((N - 1 - y) * N + x) * 4;
      normal[o] = 127.5 + (127.5 * nx) / l;
      normal[o + 1] = 127.5 + (127.5 * ny) / l;
      normal[o + 2] = 127.5 + 127.5 / l;
      normal[o + 3] = 255;
      const r = Math.hypot(x - C, y - C) / C;
      shade[i] = 1 - 0.55 * near[i] * (1 - height[i]) - 0.22 * Math.exp(-(((r - 0.8) / 0.03) ** 2));
    }
  }
  return { solid: emboss(height), relief: finishTexture(new DataTexture(normal, N, N, RGBAFormat)), shade, height };
}

/** The colours of a coin: its metal all over, a little lighter on the raised mark and darker around its foot. */
export function tint({ shade, height }: Mark, { metal, mark }: Coin): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const across = g.createLinearGradient(N * 0.2, N * 0.15, N * 0.8, N * 0.85);
  metal.forEach((m, i) => across.addColorStop(i, m));
  g.fillStyle = across;
  g.fillRect(0, 0, N, N);
  const d = g.getImageData(0, 0, N, N);
  const lift = new Color(mark).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const to = [lift.r * 255, lift.g * 255, lift.b * 255];
  for (let i = 0; i < shade.length; i++) {
    for (let k = 0; k < 3; k++) {
      const v = d.data[i * 4 + k];
      d.data[i * 4 + k] = (v + (to[k] - v) * MARK_LIFT * height[i]) * shade[i];
    }
  }
  g.putImageData(d, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The studio the metal mirrors: bright above, falling to dark below, with a wide lamp overhead and a strip on either side. */
export function studio(renderer: WebGLRenderer): Texture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 256;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 256);
  for (const [at, light] of [[0, 0.95], [0.36, 0.72], [0.5, 0.34], [0.62, 0.16], [0.8, 0.3], [1, 0.55]]) sky.addColorStop(at, blend(palette.ink, palette.page, light));
  g.fillStyle = sky;
  g.fillRect(0, 0, 16, 256);
  const back = new CanvasTexture(c);
  back.mapping = EquirectangularReflectionMapping;
  back.colorSpace = SRGBColorSpace;
  const s = new Scene();
  s.background = back;
  const lamp = (x: number, y: number, z: number, w: number, h: number, power: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(palette.page).multiplyScalar(power) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp(0, 5, 4, 8, 2.2, 7);
  lamp(-6, 1.5, 3.5, 1.1, 6, 6);
  lamp(6, 0.5, 2, 0.8, 6, 5);
  const pm = new PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.012).texture;
  pm.dispose();
  back.dispose();
  return env;
}
