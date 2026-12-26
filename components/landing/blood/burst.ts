// The card's show, drawn by the graphics card alone: every pixel of the code is
// a grain. The code bursts, the grains pour into sealed orders in two halves,
// both halves break open together, and all of it slams into one price.
// The page only sends the time; where a grain is follows from that.
import { BLOOD } from "@/lib/blood";

/** Seconds of a round at which each part starts. */
export const AT = { slam: -0.9, burst: 2.6, sealed: 3.75, open: 4.05, snap: 5.15, word: 5.52, back: 7.7, end: 8.75 };

export type Bit = [color: string, text: string];
type Box = { x: number; y: number; w: number; h: number };
export type Scene = {
  size: { w: number; h: number };
  dpr: number;
  /** Where the code and the orders go, in CSS pixels. */
  box: Box;
  code: Bit[][];
  word: string;
  mono: string;
  display: string;
};
export type Burst = { draw: (t: number) => void; close: () => void };

const MOST = 36000;
const COLS = 14;
const ROWS = 9;

const VERT = `
attribute vec2 code; attribute vec4 ink; attribute vec2 cell; attribute vec2 spot; attribute vec3 word; attribute vec4 seed;
uniform vec2 size; uniform float t; uniform float dpr; uniform float grain; uniform float bold; uniform float chip; uniform mediump float pass; uniform vec4 box; uniform float cellSize;
varying vec4 tint;
const float PI = 3.14159265;
float seg(float from, float len) { return clamp((t - from) / len, 0.0, 1.0); }
float inOut(float u) { return u < 0.5 ? 4.0 * u * u * u : 1.0 - pow(-2.0 * u + 2.0, 3.0) / 2.0; }
float out5(float u) { return 1.0 - pow(1.0 - u, 5.0); }
float back(float u) { float v = u - 1.0; return 1.0 + 2.4 * v * v * v + 1.4 * v * v; }
vec3 hex(float r, float g, float b) { return vec3(r, g, b) / 255.0; }
void main() {
  vec2 mid = box.xy + box.zw * 0.5;
  float across = (code.x - box.x) / box.z;
  float line = floor((code.y - box.y) / box.w * 5.0);

  // The lines slam in from the side, one after another.
  float came = out5(seg(${AT.slam.toFixed(2)} + line * 0.1, 0.62));
  vec2 p = code + vec2((1.0 - came) * (mod(line, 2.0) < 0.5 ? -1.0 : 1.0) * size.x * (0.9 + seed.x * 0.5), 0.0);

  // Burst: thrown by a current that depends on the place, so grains move like a liquid.
  float u1 = seg(${AT.burst.toFixed(2)} + across * 0.22 + seed.x * 0.12, 0.92);
  vec2 current = vec2(sin(code.y * 0.021 + seed.y * 1.6) + 0.5 * sin(code.x * 0.034), cos(code.x * 0.017 + seed.y * 1.3) - 0.35);
  vec2 sealed = cell + spot * cellSize;
  p = mix(p, sealed, inOut(u1)) + current * sin(PI * u1) * (0.24 + fract(seed.z * 97.0) * 0.3) * box.w;

  // Open: one wave through both halves at once; each order jumps to its own price.
  float far = abs(cell.x - mid.x) / (box.z * 0.5);
  float u2 = seg(${AT.open.toFixed(2)} + far * 0.34, 0.5);
  float crack = sin(PI * clamp(u2 * 1.6, 0.0, 1.0));
  float price = (seed.w - 0.5) * box.w * 0.62;
  p += spot * cellSize * crack * 1.7;
  p.y += price * (u2 > 0.0 ? back(u2) : 0.0) + sin(t * 5.0 + seed.w * 40.0) * 2.0 * u2;

  // Snap: everything falls onto one line, faster and faster.
  float u3 = seg(${AT.snap.toFixed(2)} + seed.w * 0.06, 0.28);
  vec2 rail = vec2(mix(box.x - box.z * 0.12, box.x + box.z * 1.12, seed.z), mid.y + spot.y * 3.0);
  p = mix(p, rail, u3 * u3 * u3);

  // And the line grows into the word.
  float side = abs(word.x - mid.x) / (box.z * 0.5);
  float u4 = seg(${AT.word.toFixed(2)} + side * 0.16 + seed.x * 0.05, 0.62);
  p = mix(p, word.xy, out5(u4));

  // Home again, into code.
  float u5 = seg(${AT.back.toFixed(2)} + seed.x * 0.14 + (1.0 - across) * 0.12, 0.78);
  p = mix(p, code, inOut(u5)) + current * sin(PI * u5) * step(0.001, u5) * 0.2 * box.w;

  // The hit shakes the card.
  float hit = t - ${(AT.snap + 0.3).toFixed(2)};
  float shock = hit > 0.0 ? exp(-hit * 6.0) : 0.0;
  p += vec2(sin(hit * 90.0), cos(hit * 76.0)) * shock * 5.0;

  vec3 red = hex(220.0, 31.0, 58.0);
  vec3 lit = seed.w > 0.72 ? hex(255.0, 255.0, 255.0) : seed.w > 0.5 ? hex(209.0, 188.0, 140.0) : red;
  float loud = sin(PI * u1);
  vec3 c = mix(ink.rgb, hex(255.0, 70.0, 84.0), loud * 0.75);
  c = mix(c, hex(74.0, 74.0, 76.0), smoothstep(0.55, 1.0, u1));
  c = mix(c, vec3(1.0), crack * step(0.001, u2));
  c = mix(c, lit, smoothstep(0.35, 1.0, u2));
  c = mix(c, vec3(1.0, 0.93, 0.9), smoothstep(0.5, 1.0, u3));
  c = mix(c, red, smoothstep(0.15, 0.9, u4));
  // A glint runs over the word once.
  float glint = exp(-pow((word.x - box.x) / box.z - (t - ${(AT.word + 0.75).toFixed(2)}) * 1.9, 2.0) * 90.0);
  c = mix(c, vec3(1.0, 0.9, 0.88), glint * u4 * (1.0 - u5));
  c = mix(c, ink.rgb, smoothstep(0.3, 1.0, u5));

  float asCode = max(1.0 - smoothstep(0.0, 0.2, u1), smoothstep(0.8, 1.0, u5));
  float asWord = u4 * (1.0 - smoothstep(0.0, 0.5, u5));
  float a = mix(mix(1.0, word.z, asWord), ink.a, asCode) * smoothstep(0.0, 0.25, came);
  float wide = mix(mix(chip, bold, asWord), grain, asCode);

  if (pass > 0.5) {
    // Light around whatever moves fast.
    float heat = loud * 0.3 + crack * 0.5 + u3 * (1.0 - smoothstep(0.0, 1.0, u4)) * 0.9 + shock * 0.8 + asWord * 0.12;
    tint = vec4(mix(c, red, 0.6), 0.0) * heat * 0.075;
    wide = (22.0 + 26.0 * shock) * dpr;
  } else tint = vec4(c * a, a);
  gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
  gl_PointSize = wide;
}`;

const FRAG = `
precision mediump float; varying vec4 tint; uniform float pass; uniform float fade;
void main() {
  float soft = 1.0;
  if (pass > 0.5) { soft = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5)); soft *= soft; }
  gl_FragColor = tint * soft * fade;
}`;

/** Every inked pixel of a drawing: place, colour and how much ink. */
function inked(scene: Scene, step: number, paint: (g: CanvasRenderingContext2D) => void) {
  const { size, dpr } = scene;
  const c = document.createElement("canvas");
  [c.width, c.height] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.scale(dpr, dpr);
  paint(g);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  const out: number[][] = [];
  for (let y = 0; y < c.height; y += step)
    for (let x = 0; x < c.width; x += step) {
      const k = (y * c.width + x) * 4;
      if (data[k + 3] > 20) out.push([(x + step / 2) / dpr, (y + step / 2) / dpr, data[k] / 255, data[k + 1] / 255, data[k + 2] / 255, data[k + 3] / 255]);
    }
  return out;
}

function paintCode(g: CanvasRenderingContext2D, { box, code, mono }: Scene) {
  const longest = Math.max(...code.map((l) => l.reduce((n, [, text]) => n + text.length, 0)));
  const row = box.h / code.length;
  g.font = `500 100px ${mono}`;
  const px = Math.min((box.w / (longest * g.measureText("0").width)) * 100, row * 0.74);
  g.font = `500 ${px}px ${mono}`;
  g.textBaseline = "middle";
  const wide = g.measureText("0").width;
  code.forEach((line, n) => {
    let at = 0;
    for (const [color, text] of line) {
      g.fillStyle = color;
      g.fillText(text, box.x + at * wide, box.y + row * (n + 0.5));
      at += text.length;
    }
  });
}

function paintWord(g: CanvasRenderingContext2D, { box, word, display }: Scene) {
  g.font = `600 100px ${display}`;
  g.letterSpacing = "-4px";
  const px = Math.min((box.w / g.measureText(word).width) * 100, box.h * 0.8);
  g.font = `600 ${px}px ${display}`;
  g.letterSpacing = `${-px * 0.04}px`;
  g.textBaseline = "alphabetic";
  const m = g.measureText(word);
  g.fillStyle = BLOOD.red;
  g.fillText(word, box.x + (box.w - m.width) / 2, box.y + box.h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

/** Null where there is no WebGL: the page then shows the code as text. */
export function openBurst(canvas: HTMLCanvasElement, scene: Scene): Burst | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const { size, dpr, box } = scene;
  [canvas.width, canvas.height] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];

  let step = 1;
  let code = inked(scene, step, (g) => paintCode(g, scene));
  while (code.length > MOST) code = inked(scene, ++step, (g) => paintCode(g, scene));
  if (!code.length) return null;
  // The word is bigger than the code, so each pixel of code holds a few grains.
  let thick = 1;
  let word = inked(scene, thick, (g) => paintWord(g, scene));
  const copies = Math.max(1, Math.min(4, Math.ceil(word.length / code.length), Math.floor(MOST / code.length)));
  for (const c of code) c[5] = 1 - Math.pow(1 - Math.min(c[5], 0.996), 1 / copies);
  code = Array.from({ length: copies }, () => code).flat();
  const n = code.length;
  while (word.length > n) word = inked(scene, ++thick, (g) => paintWord(g, scene));
  if (!word.length) return null;

  // Left stays left: grains, orders and the word are matched by where they are.
  code.sort((a, b) => a[0] - b[0]);
  word.sort((a, b) => a[0] - b[0]);
  const gap = box.w * 0.1;
  const half = (box.w - gap) / 2;
  const pitch = Math.min(half / COLS, box.h / ROWS);
  const cell = pitch * 0.62;
  const cells: [number, number, number][] = [];
  for (let x = 0; x < COLS * 2; x++)
    for (let y = 0; y < ROWS; y++) {
      const mid = box.x + box.w / 2 + (x < COLS ? -gap / 2 - (COLS - x - 0.5) * (half / COLS) : gap / 2 + (x - COLS + 0.5) * (half / COLS));
      cells.push([mid, box.y + box.h / 2 + (y - (ROWS - 1) / 2) * pitch, Math.random()]);
    }
  // Each order is a small square of grains, packed edge to edge.
  const side = Math.floor(Math.sqrt(n / cells.length));
  const filled = cells.map(() => 0);
  const per = 17;
  const data = new Float32Array(n * per);
  for (let i = 0; i < n; i++) {
    // Close to where it came from, but never two streams side by side.
    let into = Math.floor((i / n) * cells.length + (Math.random() - 0.5) * ROWS * 3);
    into = Math.min(cells.length - 1, Math.max(0, into));
    for (let k = 1; filled[into] >= n / cells.length && k < cells.length * 2; k++) {
      const next = into + (k % 2 ? k : -k);
      if (cells[next]) into = next;
    }
    const at = filled[into]++ % (side * side);
    const to = cells[into];
    const w = word[Math.min(word.length - 1, Math.floor((i / n) * word.length))];
    const spot = [((at % side) + 0.5) / side - 0.5, (Math.floor(at / side) + 0.5) / side - 0.5];
    data.set([...code[i], to[0], to[1], ...spot, w[0], w[1], w[5], Math.random(), Math.random(), i / n, to[2]], i * per);
  }
  // Every twelfth grain also gives light.
  const lights = new Float32Array(Math.floor(n / 12) * per);
  for (let i = 0; i < lights.length / per; i++) lights.set(data.subarray(i * 12 * per, (i * 12 + 1) * per), i * per);

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  // Not a React hook, though it is named like one.
  gl["useProgram"](program);
  const [grains, glow] = [data, lights].map((d) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return buffer;
  });
  const parts = [["code", 2], ["ink", 4], ["cell", 2], ["spot", 2], ["word", 3], ["seed", 4]] as const;
  const load = (buffer: WebGLBuffer | null) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let at = 0;
    for (const [name, count] of parts) {
      const where = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(where);
      gl.vertexAttribPointer(where, count, gl.FLOAT, false, per * 4, at * 4);
      at += count;
    }
  };
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [time, pass, fade] = [at("t"), at("pass"), at("fade")];
  gl.uniform2f(at("size"), size.w, size.h);
  gl.uniform4f(at("box"), box.x, box.y, box.w, box.h);
  gl.uniform1f(at("dpr"), dpr);
  gl.uniform1f(at("grain"), step);
  gl.uniform1f(at("bold"), thick);
  gl.uniform1f(at("cellSize"), cell);
  gl.uniform1f(at("chip"), Math.max(1.5, (cell * dpr) / side + 0.5));
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    draw(t) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const moving = t < 0 || (t > AT.burst && t < AT.word + 0.8) || t > AT.back;
      if (t > AT.burst) {
        load(glow);
        gl.uniform1f(pass, 1);
        gl.uniform1f(fade, 1);
        gl.uniform1f(time, t);
        gl.drawArrays(gl.POINTS, 0, lights.length / per);
      }
      load(grains);
      gl.uniform1f(pass, 0);
      // Where the grains were a moment ago, fainter: speed you can see.
      for (const [ago, strength] of moving ? [[0.036, 0.12], [0.024, 0.2], [0.012, 0.34], [0, 1]] : [[0, 1]]) {
        gl.uniform1f(fade, strength);
        gl.uniform1f(time, t - ago);
        gl.drawArrays(gl.POINTS, 0, n);
      }
    },
    close() {
      gl.deleteBuffer(grains);
      gl.deleteBuffer(glow);
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
