// What a coin is made of: its shape, the mark struck into its faces, and the
// studio it is lit in. `coins.ts` moves them.
import {
  BufferGeometry, CanvasTexture, Color, DataTexture, EquirectangularReflectionMapping, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace,
  Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, RGBAFormat, Scene, SRGBColorSpace, Vector2, type Texture, type WebGLRenderer,
} from "three";
import { palette, type Coin } from "@/lib/palette";

/** A colour part of the way from one to another. */
export const blend = (from: string, to: string, t: number) => `#${new Color(from).lerp(new Color(to), t).getHexString()}`;

/** Texture size: a coin's face is about 200 device pixels wide at most. */
const N = 512;
const C = N / 2;

/** A coin of radius 1 facing +z: a flat field, a rounded raised rim, and a milled edge when `ridges` is set. */
export function coinShape(segments: number, ridges = 0): BufferGeometry {
  const field = 0.066;
  const rim = 0.1;
  const wall = 0.066;
  const side: [number, number][] = [[0, field], [0.4, field], [0.79, field]];
  const arc = (from: [number, number], to: [number, number], n: number) => {
    for (let i = 1; i <= n; i++) {
      const t = (1 - Math.cos((Math.PI * i) / n)) / 2;
      side.push([from[0] + ((to[0] - from[0]) * i) / n, from[1] + (to[1] - from[1]) * t]);
    }
  };
  arc([0.79, field], [0.845, rim], 6);
  side.push([0.89, rim + 0.003], [0.935, rim]);
  for (let i = 1; i <= 6; i++) {
    const a = (Math.PI / 2) * (i / 6);
    side.push([0.935 + 0.065 * Math.sin(a), wall + (rim - wall) * Math.cos(a)]);
  }
  side.push([1, wall * 0.5], [1, 0]);
  // From the back face to the front, so the outside faces out.
  const points = [...side.map(([r, z]) => [r, -z]), ...side.slice(0, -1).reverse()].map(([r, z]) => new Vector2(r, z));
  const g = new LatheGeometry(points, segments);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    uv.setXY(i, 0.5 + (Math.sign(p.getZ(i)) * x) / 2, 0.5 + y / 2);
    if (ridges && Math.hypot(x, y) > 0.995) {
      const k = 1 + 0.009 * (Math.cos(Math.atan2(y, x) * ridges) - 1);
      p.setXY(i, x * k, y * k);
    }
  }
  if (ridges) {
    g.computeVertexNormals();
    // The first and last columns are the same place: give them one normal, so no seam shows.
    const n = g.attributes.normal;
    const row = points.length;
    for (let j = 0; j < row; j++) {
      const k = segments * row + j;
      const s = [n.getX(j) + n.getX(k), n.getY(j) + n.getY(k), n.getZ(j) + n.getZ(k)];
      const l = Math.hypot(...s) || 1;
      n.setXYZ(j, s[0] / l, s[1] / l, s[2] / l);
      n.setXYZ(k, s[0] / l, s[1] / l, s[2] / l);
    }
  }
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
  const write = (s: string, px: number, wide: number, weight = 600) => {
    g.font = `${weight} ${px}px ${font}`;
    const w = g.measureText(s).width;
    if (w > wide) g.font = `${weight} ${(px * wide) / w}px ${font}`;
    const m = g.measureText(s);
    g.fillText(s, C + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, C + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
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

export type Mark = { mask: HTMLCanvasElement; relief: Texture; finish: Texture };

const finishTexture = (t: Texture) => {
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

/** The mark as a struck relief, and as a finish: the mark smooth enamel, the field around it satin metal. */
export function strike(name: string, font: string): Mark {
  const mask = document.createElement("canvas");
  mask.width = mask.height = N;
  const g = mask.getContext("2d", { willReadFrequently: true })!;
  drawMark(g, name, font);
  const px = g.getImageData(0, 0, N, N).data;
  const on = new Float32Array(N * N);
  for (let i = 0; i < on.length; i++) on[i] = px[i * 4 + 3] / 255;
  const soft = blur(on, 2);
  const normal = new Uint8Array(N * N * 4);
  const finish = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const r = Math.hypot(x - C, y - C) / C;
      // One fine line turned into the field, just inside the rim.
      const at = (xx: number, yy: number) => {
        const q = Math.hypot(xx - C, yy - C) / C;
        return soft[Math.min(N - 1, Math.max(0, yy)) * N + Math.min(N - 1, Math.max(0, xx))] - 0.5 * Math.exp(-(((q - 0.725) / 0.007) ** 2));
      };
      const nx = (at(x - 1, y) - at(x + 1, y)) * 2.6;
      const ny = (at(x, y + 1) - at(x, y - 1)) * 2.6;
      const l = Math.hypot(nx, ny, 1);
      // Rows run bottom up in a texture.
      const o = ((N - 1 - y) * N + x) * 4;
      normal[o] = 127.5 + (127.5 * nx) / l;
      normal[o + 1] = 127.5 + (127.5 * ny) / l;
      normal[o + 2] = 127.5 + 127.5 / l;
      normal[o + 3] = 255;
      const rough = r > 0.8 ? 0.42 : 1 - 0.45 * on[i];
      finish[o + 1] = 255 * rough;
      // The mark is half enamel, so it stays bright whatever it mirrors.
      finish[o + 2] = 255 * (1 - 0.6 * on[i]);
      finish[o + 3] = 255;
    }
  }
  return { mask, relief: finishTexture(new DataTexture(normal, N, N, RGBAFormat)), finish: finishTexture(new DataTexture(finish, N, N, RGBAFormat)) };
}

/** The colours of a coin: its metal, with the mark laid into it. */
export function inlay(mask: HTMLCanvasElement, { metal, mark }: Coin): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  g.fillStyle = mark;
  g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = "destination-over";
  const across = g.createLinearGradient(N * 0.2, N * 0.15, N * 0.8, N * 0.85);
  metal.forEach((c, i) => across.addColorStop(i, c));
  g.fillStyle = across;
  g.fillRect(0, 0, N, N);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Which way the metal is brushed at each point: out from the middle, like the dial of a watch. */
export function sunburst(): Texture {
  const d = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const [u, v] = [x - 127.5, y - 127.5];
      const l = Math.hypot(u, v) || 1;
      const o = (y * 256 + x) * 4;
      d[o] = 127.5 + (127.5 * u) / l;
      d[o + 1] = 127.5 + (127.5 * v) / l;
      d[o + 2] = l / 128 > 0.8 ? 40 : 255 * Math.min(1, l / 24);
      d[o + 3] = 255;
    }
  }
  const t = new DataTexture(d, 256, 256, RGBAFormat);
  t.colorSpace = LinearSRGBColorSpace;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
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
