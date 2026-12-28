// The studio every 3D object is shot in: one canvas set-up, one light rig,
// one glossy material. Keeps itself smooth by lowering its own resolution.
import { createRoot, extend, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { palette } from "@/lib/palette";
import { lerp } from "./timeline";
import { wallGeometry, wallMaterial } from "./wall";

// Only what the scenes use: naming the parts keeps the rest of three out of the download.
extend({
  CapsuleGeometry: THREE.CapsuleGeometry,
  CylinderGeometry: THREE.CylinderGeometry,
  DirectionalLight: THREE.DirectionalLight,
  Group: THREE.Group,
  InstancedMesh: THREE.InstancedMesh,
  Mesh: THREE.Mesh,
  MeshStandardMaterial: THREE.MeshStandardMaterial,
  OrthographicCamera: THREE.OrthographicCamera,
  PlaneGeometry: THREE.PlaneGeometry,
  SphereGeometry: THREE.SphereGeometry,
});

/** World units visible top to bottom. */
export const VIEW_H = 7.5;

/** Soft boxes around the set, seen only as reflections: size, place, brightness. */
const BOXES = [
  { size: [9, 6], at: [0, 6, 3], turn: [Math.PI / 2, 0], light: 3.2, color: "#ffffff" },
  { size: [6, 3], at: [-6, 1.5, 3], turn: [0, Math.PI / 2], light: 2.4, color: "#ffffff" },
  { size: [5, 1.2], at: [6, 0, 2], turn: [0, -Math.PI / 2], light: 1.6, color: "#ffffff" },
  { size: [12, 12], at: [0, -5, 0], turn: [-Math.PI / 2, 0], light: 0.5, color: palette.ink },
] as const;

/** Photographs the soft boxes once. The scene reflects the photo from then on. */
function reflections(gl: THREE.WebGLRenderer) {
  const set = new THREE.Scene();
  set.background = new THREE.Color(palette.steel);
  const plane = new THREE.PlaneGeometry();
  const mats = BOXES.map(({ size, at, turn, light, color }) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(light), side: THREE.DoubleSide, toneMapped: false });
    const box = new THREE.Mesh(plane, m);
    box.scale.set(size[0], size[1], 1);
    box.position.set(at[0], at[1], at[2]);
    box.rotation.set(turn[0], turn[1], 0);
    set.add(box);
    return m;
  });
  const camera = new THREE.PMREMGenerator(gl);
  const photo = camera.fromScene(set, 0, 0.1, 1000);
  camera.dispose();
  plane.dispose();
  mats.forEach((m) => m.dispose());
  return photo;
}

function Lights({ dark }: { dark?: () => number }) {
  const key = useRef<THREE.DirectionalLight>(null);
  const wall = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.ShadowMaterial>>(null);
  const back = useMemo(() => ({ geometry: wallGeometry(), material: wallMaterial(palette.ink) }), []);
  useEffect(() => () => Object.values(back).forEach((x) => x.dispose()), [back]);
  const shot = useRef(-1);
  useFrame(({ scene, gl, clock }) => {
    const d = dark?.() ?? 0;
    scene.environmentIntensity = lerp(0.85, 0.42, d);
    if (key.current) key.current.intensity = lerp(2.2, 1.3, d);
    if (wall.current) {
      wall.current.material.opacity = 0.1 * (1 - d);
      wall.current.visible = d < 1;
    }
    // Sixty shadows a second are enough, also on a faster screen.
    // The clock starts over whenever the scene comes back on screen.
    if (Math.abs(clock.elapsedTime - shot.current) > 0.012) {
      gl.shadowMap.needsUpdate = true;
      shot.current = clock.elapsedTime;
    }
  });
  return (
    <>
      <directionalLight
        ref={key}
        position={[-2.6, 5, 9]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[384, 384]}
        shadow-radius={2}
        shadow-blurSamples={6}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 7, -7, 1, 24]} />
      </directionalLight>
      <mesh ref={wall} position={[0, 0, -3.4]} geometry={back.geometry} material={back.material} frustumCulled={false} receiveShadow />
    </>
  );
}

/** Gets everything onto the graphics card in the background, so the first frame never holds up the page. */
function Warm({ onReady }: { onReady: () => void }) {
  const [gl, scene, camera] = [useThree((s) => s.gl), useThree((s) => s.scene), useThree((s) => s.camera)];
  useLayoutEffect(() => {
    let gone = false;
    // Asking for a log makes the page wait for the graphics driver.
    Object.assign(gl.debug, { checkShaderErrors: process.env.NODE_ENV !== "production" });
    const photo = reflections(gl);
    Object.assign(scene, { environment: photo.texture });
    gl.compileAsync(scene, camera).then(() => !gone && onReady());
    return () => {
      gone = true;
      photo.dispose();
    };
  }, [gl, scene, camera, onReady]);
  return null;
}

/**
 * Sharpness gives way before smoothness: every second and a half of slow frames
 * takes a step down. If the step doesn't help, the resolution wasn't what held
 * it up (a battery saver, a busy computer), so full sharpness comes back and
 * the scene takes fewer frames instead, which leaves the page its share.
 */
function Pace({ dpr, full, set, ease }: { dpr: number; full: number; set: (dpr: number) => void; ease: () => void }) {
  const seen = useRef({ frames: 0, time: 0, before: 0, settled: false });
  useFrame((_, dt) => {
    const s = seen.current;
    if (s.settled) return;
    s.frames++;
    // One long stall counts as one slow frame, not as many.
    s.time += Math.min(dt, 0.12);
    if (s.time < 1.5) return;
    const rate = s.frames / s.time;
    [s.frames, s.time] = [0, 0];
    if (s.before && rate < s.before * 1.1) {
      s.settled = true;
      ease();
      set(full);
    } else if (rate < 40 && dpr > 0.75) {
      s.before = rate;
      set(Math.max(0.75, dpr - 0.25));
    } else s.before = 0;
  });
  return null;
}

/** A number the page moves. */
export type Follow = { get: () => number };
/** What every scene gets from the page. */
export type SceneProps = { p: Follow; still: boolean };

export type Canvas3D = HTMLCanvasElement | OffscreenCanvas;
export type Size = { width: number; height: number };
export type Studio = { resize: (size: Size) => void; setActive: (active: boolean) => void; setScrolling: (on: boolean) => void; close: () => void };

/**
 * Shortest time between two frames of a scene, in ms. A 144 Hz screen
 * then shows one every second refresh, evenly, and the graphics card has time
 * left for the page. Without it both stumble. Screens up to 100 Hz get every frame.
 */
const EVEN = 9.5;
/** While the page scrolls it goes first: every third refresh at 144 Hz, still every one at 60. */
const SCROLLING = 15.5;
/** On a computer too busy to keep up, a slower even pace beats a fast uneven one. */
const BUSY = 30;

type Setup = {
  canvas: Canvas3D;
  size: Size;
  dpr: number;
  active: boolean;
  dark?: () => number;
  scene: ReactNode;
  onFail: () => void;
};

/** Opens the studio on a canvas and keeps drawing one scene in it. */
export function openStudio({ canvas, size, dpr: full, active, dark, scene, onFail }: Setup): Studio {
  const root = createRoot(canvas);
  const now = { size, active, ready: false, dpr: full, closed: false, scrolling: false, busy: false };
  let next = 0;
  let [drawn, seconds] = [0, 0];
  const onReady = () => {
    now.ready = true;
    draw();
  };
  const setDpr = (dpr: number) => {
    now.dpr = dpr;
    draw();
  };
  const ease = () => {
    now.busy = true;
  };
  const draw = () => {
    if (now.closed || !now.size.width || !now.size.height) return;
    root
      .configure({
        size: { ...now.size, top: 0, left: 0 },
        shadows: { type: THREE.VSMShadowMap, autoUpdate: false },
        // Off screen it draws once, so it is there before you arrive.
        frameloop: !now.ready ? "never" : now.active ? "never" : "demand",
        dpr: now.dpr,
        // The usual film look greys strong colours; this one keeps them.
        gl: { antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping },
        camera: { fov: 30, near: 1, far: 40, position: [0, 0, 14] },
      })
      .catch(onFail);
    const store = root.render(
      <>
        <Lights dark={dark} />
        {scene}
        <Warm onReady={onReady} />
        {now.active && now.ready && <Pace dpr={now.dpr} full={full} set={setDpr} ease={ease} />}
      </>,
    );
    cancelAnimationFrame(next);
    if (!now.active || !now.ready) return;
    const tick = (time: number) => {
      next = requestAnimationFrame(tick);
      if (time - drawn < (now.busy ? BUSY : now.scrolling ? SCROLLING : EVEN)) return;
      // Its own clock, so time spent off screen or resizing never makes it jump.
      seconds += Math.min(time - drawn, 100) / 1000;
      drawn = time;
      store.getState().advance(seconds);
    };
    next = requestAnimationFrame(tick);
  };
  draw();
  return {
    resize: (next) => {
      if (next.width === now.size.width && next.height === now.size.height) return;
      now.size = next;
      draw();
    },
    setActive: (next) => {
      if (next === now.active) return;
      now.active = next;
      draw();
    },
    setScrolling: (on) => {
      now.scrolling = on;
    },
    close: () => {
      now.closed = true;
      cancelAnimationFrame(next);
      root.unmount();
    },
  };
}
