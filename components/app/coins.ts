// The 3D coins of the order form: one you pay with, one you get, and the pile
// that lands when an order fills. One WebGL canvas for the whole page, made
// once and lent to the form while an order is on its way. World units are CSS
// pixels, with the origin in the middle of the canvas, so the coins line up
// with the page around them.
import {
  AmbientLight, CanvasTexture, Color, DirectionalLight, Euler, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PMREMGenerator, Quaternion, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, type Texture,
} from "three";
import { palette } from "@/lib/palette";
import { rng } from "@/lib/rng";

/** A place on the canvas, from its top left corner. */
export type Spot = { x: number; y: number };
export type Coins = {
  canvas: HTMLCanvasElement;
  /** Names the two coins and fits the canvas to `box`, in its font. Cheap when nothing changed, so call it ahead. */
  ready(pay: string, get: string, box: HTMLElement): void;
  /** Both coins rise from the form to their places and turn over once. */
  show(from: [Spot, Spot], to: [Spot, Spot], r: number): void;
  /** They shrink back to where they came from. */
  hide(to: [Spot, Spot]): void;
  /** The paid coin moves over the slot and drops in. */
  drop(slot: Spot): void;
  /** The order filled: coins rain down and a large one lands in front. */
  rain(floor: Spot): void;
  /** It didn't: the paid coin comes back out of the slot. */
  back(slot: Spot): void;
  stop(): void;
};

/** From the start of `drop` until the coin is gone, in ms. */
export const DROP_MS = 980;
const FOV = 24;
const PILE = 76;
const BIG = 46;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
/** Progress of a part that starts at `at` and lasts `len` seconds. */
const part = (t: number, at: number, len: number) => clamp((t - at) / len);
const out = (t: number) => 1 - (1 - t) ** 4;
const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A coin of radius 1 facing +z: a raised rim, a milled edge, and its name on both faces. */
function coinShape(segments: number) {
  const T = 0.11;
  const half = [[0, T * 0.7], [0.8, T * 0.7], [0.83, T], [0.95, T], [1, T * 0.6]];
  // From the back face to the front, so the outside faces out.
  const g = new LatheGeometry([...half.map(([r, z]) => [r, -z]), ...half.slice().reverse()].map(([r, z]) => new Vector2(r, z)), segments);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const row = half.length * 2;
  for (let i = 0; i < p.count; i++) {
    const milled = Math.hypot(p.getX(i), p.getY(i)) > 0.97 && Math.floor(i / row) % 2 ? 0.985 : 1;
    p.setXY(i, p.getX(i) * milled, p.getY(i) * milled);
    uv.setXY(i, 0.5 + (Math.sign(p.getZ(i)) * p.getX(i)) / 2, 0.5 + p.getY(i) / 2);
  }
  return g;
}

function face(name: string, font: string, body: string, mark: string): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = body;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = mark;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  let px = 230;
  g.font = `600 ${px}px ${font}`;
  px = Math.min(px, (px * 340) / g.measureText(name).width);
  g.font = `600 ${px}px ${font}`;
  const m = g.measureText(name);
  g.fillText(name, 256, 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A quiet studio: a wide lamp overhead, one at each side. */
function studio(renderer: WebGLRenderer) {
  const s = new Scene();
  s.background = new Color(palette.steel);
  const lamp = (x: number, y: number, z: number, w: number, h: number, power: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(palette.page).multiplyScalar(power) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp(0, 6, 3, 9, 4, 5);
  lamp(-7, 1, 3, 2, 7, 3);
  lamp(7, 0, 2, 2, 7, 2);
  const pm = new PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return env;
}

type Pose = { x: number; y: number; r: number; rx: number; ry: number };
type Fall = { x: number; y: number; z: number; r: number; at: number; from: number; rest: Quaternion; axis: Vector3; spin: number };

function make(): Coins {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const canvas = renderer.domElement;
  const scene = new Scene();
  scene.environment = studio(renderer);
  scene.add(new AmbientLight(palette.page, 0.35));
  const sun = new DirectionalLight(palette.page, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const camera = new PerspectiveCamera(FOV, 1, 10, 6000);

  const floor = new Plane(new Vector3(0, 1, 0), 1e6);
  const payLook = new MeshStandardMaterial({ roughness: 0.36, metalness: 0.35, clippingPlanes: [floor] });
  const getLook = new MeshStandardMaterial({ roughness: 0.34, metalness: 0.3, envMapIntensity: 0.8 });
  const shape = coinShape(200);
  const pay = new Mesh(shape, payLook);
  const get = new Mesh(shape, getLook);
  const pile = new InstancedMesh(coinShape(64), getLook, PILE);
  pile.frustumCulled = false;
  for (const m of [pay, get, pile]) m.castShadow = m.receiveShadow = true;

  // Soft contact shadows, drawn once.
  const blot = document.createElement("canvas");
  blot.width = blot.height = 128;
  const bg = blot.getContext("2d")!;
  const grad = bg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, palette.ink);
  grad.addColorStop(1, `${palette.ink}00`);
  bg.fillStyle = grad;
  bg.fillRect(0, 0, 128, 128);
  const shade = () => new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: new CanvasTexture(blot), transparent: true, opacity: 0, depthWrite: false }));
  const under = [shade(), shade(), shade()];
  const stage = new Group();
  stage.add(...under, pay, get, pile);
  scene.add(stage);

  let W = 1;
  let H = 1;
  let raf = 0;
  let began = 0;
  let step: (t: number) => boolean = () => false;
  const now: [Pose, Pose] = [
    { x: 0, y: 0, r: 0, rx: 0, ry: 0 },
    { x: 0, y: 0, r: 0, rx: 0, ry: 0 },
  ];
  const at = (s: Spot) => ({ x: s.x - W / 2, y: H / 2 - s.y });

  const put = (i: 0 | 1, p: Pose, shadow: number) => {
    now[i] = p;
    const m = i ? get : pay;
    m.visible = p.r > 0.5;
    m.position.set(p.x, p.y, 0);
    m.scale.setScalar(Math.max(0.001, p.r));
    m.rotation.set(p.rx, p.ry, 0);
    const u = under[i];
    u.position.set(p.x, p.y - p.r - 9, -30);
    u.scale.set(p.r * 1.7, 11, 1);
    u.material.opacity = m.visible ? shadow : 0;
  };

  /** Runs `f` every frame until it says it is done. */
  const run = (f: (t: number) => boolean) => {
    cancelAnimationFrame(raf);
    began = performance.now();
    step = f;
    const frame = () => {
      const more = step((performance.now() - began) / 1000);
      renderer.render(scene, camera);
      raf = more ? requestAnimationFrame(frame) : 0;
    };
    frame();
  };

  const falls: Fall[] = [];
  const spare = { m: new Matrix4(), q: new Quaternion(), p: new Vector3(), s: new Vector3() };
  const GRAVITY = 1500;
  /** Height above the resting place, `t` seconds after letting go from `h`, with one small bounce. */
  const height = (h: number, t: number) => {
    const hit = Math.sqrt((2 * h) / GRAVITY);
    if (t < hit) return h - (GRAVITY * t * t) / 2;
    const v = GRAVITY * hit * 0.2;
    return Math.max(0, v * (t - hit) - (GRAVITY * (t - hit) ** 2) / 2);
  };

  let named = "";
  const size = (w: number, h: number) => {
    if ((w === W && h === H) || !w || !h) return;
    W = w;
    H = h;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.set(0, 0, h / 2 / Math.tan((FOV * Math.PI) / 360));
    camera.updateProjectionMatrix();
    sun.position.set(-w * 0.35, h * 0.9, 420);
    Object.assign(sun.shadow.camera, { left: -w * 0.7, right: w * 0.7, top: h * 0.6, bottom: -h * 0.6, near: 1, far: 1600 });
    sun.shadow.camera.updateProjectionMatrix();
  };

  return {
    canvas,
    ready(a, b, box) {
      size(Math.round(box.clientWidth), Math.round(box.clientHeight));
      if (named === `${a}/${b}`) return;
      named = `${a}/${b}`;
      const font = getComputedStyle(box).getPropertyValue("--font-display");
      payLook.map?.dispose();
      getLook.map?.dispose();
      payLook.map = face(a, font, palette.you, palette.onYou);
      getLook.map = face(b, font, palette.line, palette.ink);
      payLook.needsUpdate = getLook.needsUpdate = true;
      // Everything drawn once, unseen, so the first order starts without a hitch.
      pay.visible = get.visible = pile.visible = true;
      renderer.render(scene, camera);
      pay.visible = get.visible = pile.visible = false;
      renderer.render(scene, camera);
    },
    show(from, to, r) {
      floor.constant = 1e6;
      pile.visible = false;
      under[2].visible = false;
      const a = from.map(at);
      const b = to.map(at);
      run((t) => {
        for (const i of [0, 1] as const) {
          const go = out(part(t, 0.03 * i, 0.7));
          const turn = inOut(part(t, 0.22 + 0.07 * i, 1));
          const rest = i ? -0.5 : 0.5;
          const sway = part(t, 1.2, 1) * Math.sin((t - 1.2) * 1.1 + i) * 0.09;
          put(i, { x: mix(a[i].x, b[i].x, go), y: mix(a[i].y, b[i].y, go), r: mix(7, r, go), rx: 0.16 * turn, ry: turn * (Math.PI * 2 + rest) + sway }, 0.16 * go);
        }
        return true;
      });
    },
    hide(to) {
      const a = [{ ...now[0] }, { ...now[1] }];
      const b = to.map(at);
      run((t) => {
        const go = out(part(t, 0, 0.5));
        for (const i of [0, 1] as const) put(i, { x: mix(a[i].x, b[i].x, go), y: mix(a[i].y, b[i].y, go), r: a[i].r * (1 - go), rx: a[i].rx * (1 - go), ry: a[i].ry }, 0.16 * (1 - go));
        return t < 0.5;
      });
    },
    drop(slot) {
      const a = [{ ...now[0] }, { ...now[1] }];
      const s = at(slot);
      floor.constant = -s.y;
      // On to the next time it faces us, by the shorter way that still turns.
      const facing = Math.ceil(a[0].ry / (Math.PI * 2) + 0.4) * Math.PI * 2;
      run((t) => {
        const go = inOut(part(t, 0, 0.55));
        const sink = part(t, 0.56, 0.4) ** 2.2;
        const r = mix(a[0].r, BIG, go);
        put(0, { x: mix(a[0].x, s.x, go), y: mix(a[0].y, s.y + BIG + 24, go) - sink * (BIG * 2 + 34), r, rx: a[0].rx * (1 - go), ry: mix(a[0].ry, facing, go) }, 0.16 * (1 - go));
        const gone = out(part(t, 0, 0.35));
        put(1, { ...a[1], r: a[1].r * (1 - gone) }, 0.16 * (1 - gone));
        return t < DROP_MS / 1000;
      });
    },
    rain(spot) {
      const f = at(spot);
      floor.constant = 1e6;
      const roll = rng(7);
      falls.length = 0;
      for (let i = 0; i < PILE; i++) {
        const up = i / PILE;
        const x = (((i * 0.618034) % 1) - 0.5) * (W + 30) + (roll() - 0.5) * 14;
        const z = mix(34, -70, up) + (roll() - 0.5) * 16;
        const rest = new Quaternion()
          .setFromEuler(new Euler(0, 0, (roll() - 0.5) * 0.7))
          .multiply(new Quaternion().setFromEuler(new Euler(-1.12 + (roll() - 0.5) * 0.6, 0, 0)))
          .multiply(new Quaternion().setFromEuler(new Euler(0, 0, roll() * Math.PI * 2)));
        falls.push({
          x, z, rest,
          y: f.y + 7 + up * (34 + 16 * Math.sin((x / W) * 9)),
          r: 19,
          at: up * 0.75 + roll() * 0.2,
          from: H / 2 - f.y + 60 + roll() * 60,
          axis: new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(),
          spin: 5 + roll() * 7,
        });
      }
      pile.visible = true;
      under[2].visible = true;
      under[2].position.set(0, f.y - 4, -90);
      under[2].scale.set(W * 1.15, 34, 1);
      const drop = H / 2 - f.y + BIG;
      const hit = Math.sqrt((2 * drop) / GRAVITY);
      run((t) => {
        falls.forEach((c, i) => {
          const s = t - c.at;
          const land = Math.sqrt((2 * c.from) / GRAVITY);
          spare.p.set(c.x, c.y + (s < 0 ? 4000 : height(c.from, s)), c.z);
          spare.q.setFromAxisAngle(c.axis, c.spin * Math.max(0, land - Math.max(0, s))).premultiply(c.rest);
          pile.setMatrixAt(i, spare.m.compose(spare.p, spare.q, spare.s.setScalar(c.r)));
        });
        pile.instanceMatrix.needsUpdate = true;
        under[2].material.opacity = 0.2 * part(t, 0.4, 0.8);
        // The large one, last and in front.
        const s = t - 0.7;
        const turn = out(part(s, 0, hit + 0.75));
        put(0, { ...now[0], r: 0 }, 0);
        put(1, { x: 0, y: s < 0 ? 4000 : f.y + BIG * 0.8 + height(drop, s), r: BIG, rx: 0.12 * turn, ry: (1 - turn) * -7 + 0.32 * turn }, 0);
        get.position.z = 74;
        return t < 3;
      });
    },
    back(slot) {
      const s = at(slot);
      floor.constant = -s.y;
      run((t) => {
        const up = out(part(t, 0.1, 0.9));
        put(0, { x: s.x, y: mix(s.y - BIG - 10, s.y + BIG + 16, up), r: BIG, rx: 0.12 * up, ry: 0.42 * inOut(part(t, 0.35, 0.9)) }, 0);
        put(1, { ...now[1], r: 0 }, 0);
        return t < 1.4;
      });
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      pay.visible = get.visible = pile.visible = false;
      for (const u of under) u.material.opacity = 0;
      renderer.render(scene, camera);
    },
  };
}

let one: Coins | null | undefined;
/** The page's coins, or null where there is no WebGL: the order goes through the same without them. */
export function getCoins(): Coins | null {
  if (one === undefined) {
    try {
      one = make();
    } catch {
      one = null;
    }
  }
  return one;
}
