"use client";

// Short 3D pin: sealed orders drop into the batch's four commit slots (two per
// leader), then the slots harden into blocks and chain up. Driven by scroll `p`.
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import type { MotionValue } from "motion/react";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const GAP = 1.5;
// Eight slots: A's last 2 before the batch, the batch (A2 + B2), B's reveal 2, then C.
const SLOTS = [
  { turn: 0, role: "before" },
  { turn: 0, role: "before" },
  { turn: 0, role: "commit" },
  { turn: 0, role: "commit" },
  { turn: 1, role: "commit" },
  { turn: 1, role: "commit" },
  { turn: 1, role: "reveal" },
  { turn: 1, role: "reveal" },
] as const;
const COLORS = [new THREE.Color("#4f8dff"), new THREE.Color("#1fd1bd")];
const DIM = new THREE.Color("#3a4458");
const X = (i: number) => (i - (SLOTS.length - 1) / 2) * GAP;
const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (p: number, a: number, b: number) => {
  const t = clamp((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how solid slot i is. Commit slots harden in order, 0.42..0.7. */
function solid(i: number, p: number) {
  const role = SLOTS[i].role;
  if (role === "before") return 0.55;
  if (role === "commit") return ramp(p, 0.42 + (i - 2) * 0.06, 0.52 + (i - 2) * 0.06);
  return ramp(p, 0.78 + (i - 6) * 0.06, 0.88 + (i - 6) * 0.06) * 0.6;
}

function Slot({ i, p }: { i: number; p: MotionValue<number> }) {
  const edges = useRef<THREE.LineBasicMaterial>(null);
  const shell = useRef<THREE.MeshStandardMaterial>(null);
  const color = SLOTS[i].role === "commit" ? COLORS[SLOTS[i].turn] : DIM;
  const white = useMemo(() => new THREE.Color("#ffffff"), []);
  useFrame(() => {
    const v = p.get();
    const s = solid(i, v);
    const wave = Math.exp(-Math.pow((ramp(v, 0.6, 0.85) * 11 - i - 1) / 1.1, 2));
    const e = edges.current!;
    e.color.copy(color).lerp(white, wave * 0.8);
    e.opacity = SLOTS[i].role === "before" ? 0.5 : 0.35 + 0.65 * Math.max(s, 0.3);
    const m = shell.current!;
    m.opacity = 0.05 + 0.92 * s;
    m.emissiveIntensity = 0.1 + 0.3 * s + 1.4 * wave;
  });
  return (
    <group position={[X(i), 0, 0]}>
      <lineSegments geometry={edgeGeo}>
        <lineBasicMaterial ref={edges} color={color} transparent toneMapped={false} />
      </lineSegments>
      <mesh>
        <boxGeometry args={[0.97, 0.97, 0.97]} />
        <meshStandardMaterial ref={shell} color="#0b111d" emissive={color} metalness={0.6} roughness={0.3} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

function Links({ p }: { p: MotionValue<number> }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const v = p.get();
    for (let i = 0; i < SLOTS.length - 1; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const on = Math.min(solid(i, v), solid(i + 1, v) > 0.5 ? 1 : solid(i + 1, v) * 2);
      m.scale.set(Math.max(0.001, on), 1, 1);
    }
  });
  return (
    <>
      {SLOTS.slice(1).map((_, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} position={[(X(i) + X(i + 1)) / 2, 0, 0]}>
          <boxGeometry args={[GAP - 0.97, 0.07, 0.07]} />
          <meshBasicMaterial color="#6f7c96" toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

// Sealed orders: small chips that fall into the four commit slots between p 0.05 and 0.4.
const CHIPS = Array.from({ length: 22 }, (_, n) => {
  const slot = 2 + (n % 4);
  const r = Math.sin(n * 91.7) * 0.5 + 0.5;
  const r2 = Math.sin(n * 37.3) * 0.5 + 0.5;
  return {
    slot,
    t0: 0.05 + (n / 22) * 0.3,
    pos: [X(slot) + (r - 0.5) * 0.55, -0.32 + Math.floor(n / 4) * 0.13, (r2 - 0.5) * 0.55] as const,
  };
});

function Chips({ p }: { p: MotionValue<number> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colors = useMemo(() => CHIPS.map((c) => COLORS[SLOTS[c.slot].turn]), []);
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const v = p.get();
    CHIPS.forEach((c, n) => {
      const t = ramp(v, c.t0, c.t0 + 0.08);
      dummy.position.set(c.pos[0], c.pos[1] + (1 - t) * 4, c.pos[2]);
      dummy.scale.setScalar(t > 0 ? 0.12 : 0.0001);
      dummy.updateMatrix();
      m.setMatrixAt(n, dummy.matrix);
      m.setColorAt(n, colors[n]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, CHIPS.length]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** The batch under its four commit slots: A's half, B's half. */
function BatchBar({ p }: { p: MotionValue<number> }) {
  const refs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(() => {
    const o = 0.25 + 0.75 * ramp(p.get(), 0.42, 0.7);
    refs.current.forEach((m) => m && (m.opacity = o));
  });
  return (
    <>
      {[0, 1].map((t) => (
        <mesh key={t} position={[(X(2 + t * 2) + X(3 + t * 2)) / 2, -0.72, 0.5]}>
          <boxGeometry args={[GAP + 0.97, 0.07, 0.04]} />
          <meshBasicMaterial ref={(m) => void (refs.current[t] = m)} color={COLORS[t]} transparent toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/** Leaders A and B above their four slots; their light is on while sealed orders land. */
function Leaders({ p, reduced }: { p: MotionValue<number>; reduced: boolean }) {
  const gems = useRef<(THREE.Mesh | null)[]>([]);
  const cones = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame((state, dt) => {
    const v = p.get();
    const t = reduced ? 0 : state.clock.elapsedTime;
    const k = Math.min(1, dt * 5);
    for (let i = 0; i < 2; i++) {
      const g = gems.current[i];
      if (g) {
        g.rotation.y = t * 0.9 + i;
        g.position.y = 2.25 + (reduced ? 0 : Math.sin(t * 2 + i) * 0.06);
      }
      // A lights first, then B, while orders drop in; both go out as the batch closes.
      const on = v > 0.02 + i * 0.12 && v < 0.44 ? 1 : 0;
      const c = cones.current[i];
      if (c) c.opacity += (on * 0.018 - c.opacity) * k;
    }
  });
  return (
    <>
      {[0, 1].map((i) => (
        <group key={i} position={[(X(i * 4) + X(i * 4 + 3)) / 2, 0, 0]}>
          <mesh ref={(m) => void (gems.current[i] = m)} position={[0, 2.25, 0]}>
            <octahedronGeometry args={[0.24]} />
            <meshBasicMaterial color={COLORS[i].clone().multiplyScalar(2)} toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.2, 0]}>
            <coneGeometry args={[2.7, 2.1, 48, 1, true]} />
            <meshBasicMaterial
              ref={(m) => void (cones.current[i] = m)}
              color={COLORS[i]}
              transparent
              opacity={0}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Rig({ p, reduced }: { p: MotionValue<number>; reduced: boolean }) {
  const { camera, size } = useThree();
  const portrait = size.width / size.height < 1;
  useFrame((state) => {
    const v = p.get();
    const t = reduced ? 0 : state.clock.elapsedTime;
    const pull = portrait ? 2.3 : 1;
    // Start close and above the commit slots, pull back along the chain as it locks.
    const a = ramp(v, 0.35, 0.95);
    camera.position.set((1.2 - a * 2.2 + Math.sin(t * 0.2) * 0.2) * pull, (5 - a * 1.8) * pull, (10 + a * 4) * pull);
    camera.lookAt(0.4 - a * 0.4, -0.4, 0);
  });
  return null;
}

export function BlockScene({ p, reduced }: { p: MotionValue<number>; reduced: boolean }) {
  const portrait = useThree((s) => s.size.width / s.size.height < 1);
  return (
    <>
      {/* Fog scales with how far back the camera sits, so portrait screens still see the chain. */}
      <fog key={portrait ? "p" : "l"} attach="fog" args={["#04060b", portrait ? 24 : 10, portrait ? 70 : 26]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 8, 5]} intensity={1.1} />
      <Rig p={p} reduced={reduced} />
      {SLOTS.map((_, i) => (
        <Slot key={i} i={i} p={p} />
      ))}
      <Links p={p} />
      <BatchBar p={p} />
      <Chips p={p} />
      <Leaders p={p} reduced={reduced} />
      <gridHelper args={[40, 40, "#111827", "#0a0f19"]} position={[0, -0.8, 0]} />
      <EffectComposer multisampling={0}>
        <Bloom intensity={1} luminanceThreshold={0.3} mipmapBlur />
        <Vignette eskil={false} offset={0.25} darkness={0.85} />
      </EffectComposer>
    </>
  );
}
