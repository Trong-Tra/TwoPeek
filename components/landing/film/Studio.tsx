"use client";

// The studio every 3D object is shot in: one canvas set-up, one light rig,
// one glossy material. Keeps itself smooth by lowering its own resolution.
import { createRoot, extend, useFrame, useThree, type ReconcilerRoot } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { palette } from "@/lib/palette";
import { lerp } from "./timeline";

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
  ShadowMaterial: THREE.ShadowMaterial,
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
  const wall = useRef<THREE.ShadowMaterial>(null);
  const shot = useRef(-1);
  useFrame(({ scene, gl, clock }) => {
    const d = dark?.() ?? 0;
    scene.environmentIntensity = lerp(0.85, 0.42, d);
    if (key.current) key.current.intensity = lerp(2.2, 1.3, d);
    if (wall.current) wall.current.opacity = 0.1 * (1 - d);
    // Sixty shadows a second are enough, also on a faster screen.
    if (clock.elapsedTime - shot.current > 0.012) {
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
        shadow-mapSize={[768, 768]}
        shadow-radius={4}
        shadow-blurSamples={8}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 7, -7, 1, 24]} />
      </directionalLight>
      <mesh position={[0, 0, -3.4]} receiveShadow>
        <planeGeometry args={[60, 30]} />
        <shadowMaterial ref={wall} color={palette.ink} transparent opacity={0.1} />
      </mesh>
    </>
  );
}

/** Gets everything onto the graphics card in the background, so the first frame never holds up the page. */
function Warm({ onReady }: { onReady: (ready: true) => void }) {
  const [gl, scene, camera] = [useThree((s) => s.gl), useThree((s) => s.scene), useThree((s) => s.camera)];
  useLayoutEffect(() => {
    let gone = false;
    // Asking for a log makes the page wait for the graphics driver.
    Object.assign(gl.debug, { checkShaderErrors: process.env.NODE_ENV !== "production" });
    const photo = reflections(gl);
    Object.assign(scene, { environment: photo.texture });
    gl.compileAsync(scene, camera).then(() => !gone && onReady(true));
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
 * it up (a battery saver, a busy computer), so full sharpness comes back.
 */
function Pace({ dpr, full, set }: { dpr: number; full: number; set: (dpr: number) => void }) {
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
      set(full);
    } else if (rate < 48 && dpr > 0.75) {
      s.before = rate;
      set(Math.max(0.75, dpr - 0.25));
    } else s.before = 0;
  });
  return null;
}

/** What every scene gets from the page. */
export type SceneProps = { p: MotionValue<number>; still: boolean };

export function Studio({ active, dark, children }: { active: boolean; dark?: () => number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const root = useRef<ReconcilerRoot<HTMLCanvasElement> | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [full] = useState(() => Math.min(window.devicePixelRatio, 1.5));
  const [dpr, setDpr] = useState(full);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const canvas = document.createElement("canvas");
    canvas.style.display = "block";
    el.append(canvas);
    root.current = createRoot(canvas);
    const watch = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    watch.observe(el);
    return () => {
      watch.disconnect();
      root.current?.unmount();
      root.current = null;
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    const r = root.current;
    if (!r || !size?.width || !size.height) return;
    r.configure({
      size: { ...size, top: 0, left: 0 },
      shadows: { type: THREE.VSMShadowMap, autoUpdate: false },
      // Off screen it draws once, so it is there before you arrive.
      frameloop: !ready ? "never" : active ? "always" : "demand",
      dpr,
      // The usual film look greys strong colours; this one keeps them.
      gl: { antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping },
      camera: { fov: 30, near: 1, far: 40, position: [0, 0, 14] },
    });
    r.render(
      <>
        <Lights dark={dark} />
        {children}
        <Warm onReady={setReady} />
        {active && ready && <Pace dpr={dpr} full={full} set={setDpr} />}
      </>,
    );
  }, [size, ready, active, dpr, full, dark, children]);

  return <div ref={box} className="absolute inset-0 overflow-hidden" />;
}
