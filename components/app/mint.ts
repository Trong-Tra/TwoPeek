// What a coin is made of: its shape, the mark struck into its faces, and the
// studio it is lit in. `coins.ts` moves them.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, EquirectangularReflectionMapping, LatheGeometry, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, NoColorSpace, PlaneGeometry, PMREMGenerator, RGBAFormat, Scene, SRGBColorSpace, Vector2, type Texture, type WebGLRenderer,
} from "three";
import { coinOf, palette } from "@/lib/palette";
import { FIELD, N, RING, type Drawing, type Job, type Pressed, type Rgb } from "./relief";

/** A colour part of the way from one to another. */
export const blend = (from: string, to: string, t: number) => `#${new Color(from).lerp(new Color(to), t).getHexString()}`;

/** Both faces share one picture: the front on its left half, the back on its right. */
const across = (x: number, front: boolean) => (front ? 0.25 + x / 4 : 0.75 - x / 4);

/** A coin of radius 1 facing +z: a flat field and a rounded raised rim. With `ridges`, a milled band runs round the edge between two smooth lips, so the outline stays a clean circle. */
export function coinShape(segments: number, ridges = 0): BufferGeometry {
  const rim = 0.112;
  const side: [number, number][] = [[0, FIELD], [0.45, FIELD], [0.89, FIELD]];
  // A narrow rim: a short slope up, a flat top, a rounded shoulder.
  for (let i = 1; i <= 5; i++) side.push([0.89 + 0.025 * (i / 5), FIELD + ((rim - FIELD) * (1 - Math.cos((Math.PI * i) / 5))) / 2]);
  side.push([0.94, rim + 0.001]);
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI / 2) * (i / 8);
    side.push([0.965 + 0.035 * Math.sin(a), 0.08 + (rim - 0.08) * Math.cos(a)]);
  }
  const band = side.length;
  side.push([1, 0.05], [0.992, 0.044], [0.992, 0]);
  // From the back face to the front, so the outside faces out.
  // The back's picture ends at its lip, which is there twice, so the band wears the front's.
  const row = [
    ...side.slice(0, band + 1).map((p) => ({ p: [p[0], -p[1]], cut: false, front: false })),
    ...side.slice(band).map((p, i) => ({ p: [p[0], -p[1]], cut: i > 0, front: true })),
    ...side.map((p, i) => ({ p, cut: i > band, front: true })).slice(0, -1).reverse(),
  ];
  const g = new LatheGeometry(row.map(({ p }) => new Vector2(p[0], p[1])), segments);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    uv.setXY(i, across(x, row[i % row.length].front), 0.5 + y / 2);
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

/** The token's mark in white on `g`, about two thirds of the face wide. Tokens without a drawn one get their ticker. */
function drawMark(g: CanvasRenderingContext2D, name: string, font: string) {
  const C = 256;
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

/** The keyhole of our own mark, split down the middle. */
function drawKeyhole(g: CanvasRenderingContext2D) {
  g.fillStyle = palette.page;
  g.translate(256, 256);
  g.scale(2.1, 2.1);
  g.translate(-100, -101);
  for (const [path, x] of [["M100 32 A44 44 0 0 0 81.7 116 L64 170 L100 170 Z", -4], ["M100 32 A44 44 0 0 1 118.3 116 L136 170 L100 170 Z", 4]] as const) {
    g.translate(x, 0);
    g.fill(new Path2D(path));
    g.translate(-x, 0);
  }
}

/** Letters along a circle, `r` being their middle: over the top, or under the bottom, both reading left to right. */
function drawRing(g: CanvasRenderingContext2D, text: string, font: string, r: number, size: number, under: boolean) {
  g.fillStyle = palette.page;
  g.font = `700 ${size}px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const gap = size * 0.2;
  const wide = [...text].map((c) => g.measureText(c).width + gap);
  let a = -wide.reduce((s, w) => s + w, 0) / 2 / r;
  [...text].forEach((c, i) => {
    a += wide[i] / 2 / r;
    g.save();
    g.translate(N / 2, N / 2);
    g.rotate(under ? -a : a);
    g.fillText(c, 0, (under ? r : -r) + size * 0.36);
    g.restore();
    a += wide[i] / 2 / r;
  });
}

const paint = (f: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  f(g);
  return g.getImageData(0, 0, N, N).data.buffer;
};

/** The drawings a face is pressed from: its mark, and the letters round it. */
function drawFace(mark: (g: CanvasRenderingContext2D) => void, words: [string, string], font: string): Drawing {
  return {
    mark: paint((g) => {
      g.scale(N / 512, N / 512);
      mark(g);
    }),
    type: paint((g) => {
      drawRing(g, words[0], font, (RING * N) / 2, 50, false);
      drawRing(g, words[1], font, (RING * N) / 2, 50, true);
    }),
  };
}

/** A token's coin, ready to wear. */
export type Mark = { solid: BufferGeometry; relief: Texture; colour: Texture };

const picture = (data: Uint8Array, space: string) => {
  const t = new DataTexture(data, 2 * N, N, RGBAFormat);
  t.colorSpace = space;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

const seedOf = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

let press: Worker | undefined;
const waiting = new Map<number, (p: Pressed) => void>();
let jobs = 0;

/** Strikes a token's coin away from the page's own thread: its mark in front, our keyhole behind. */
export async function strike(name: string, font: string): Promise<Mark> {
  const coin = coinOf(name);
  const first = !press;
  if (!press) {
    press = new Worker(new URL("./press.ts", import.meta.url), { type: "module" });
    press.onmessage = (e: MessageEvent<Pressed>) => {
      waiting.get(e.data.id)?.(e.data);
      waiting.delete(e.data.id);
    };
  }
  const rgb = (c: string) => {
    const q = new Color(c).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
    return [q.r * 255, q.g * 255, q.b * 255] as Rgb;
  };
  const front = drawFace((g) => drawMark(g, name, font), [coin.name.toUpperCase(), name.toUpperCase()], font);
  const back = first ? drawFace(drawKeyhole, ["TWOPEEK", "SEALED BATCH"], font) : undefined;
  const job: Job = { id: jobs++, front, back, seed: seedOf(name), metal: [rgb(coin.metal[0]), rgb(coin.metal[1])], mark: rgb(coin.mark), steel: rgb(palette.steel), ink: rgb(palette.ink) };
  const p = await new Promise<Pressed>((done) => {
    waiting.set(job.id, done);
    press!.postMessage(job, [front, back].flatMap((d) => (d ? [d.mark, d.type] : [])));
  });
  const solid = new BufferGeometry();
  solid.setAttribute("position", new BufferAttribute(p.position, 3));
  solid.setAttribute("uv", new BufferAttribute(p.uv, 2));
  solid.setAttribute("normal", new BufferAttribute(p.normal, 3));
  solid.setIndex(new BufferAttribute(p.index, 1));
  return { solid, relief: picture(p.relief, NoColorSpace), colour: picture(p.colour, SRGBColorSpace) };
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
