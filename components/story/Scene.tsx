"use client";

// The scroll film's 3D world. Everything is a pure function of the smoothed
// scroll progress `p`, so scrolling back replays the film in reverse.
import { Grid, Html, Sparkles } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { formatPrice, type Scenario } from "@/lib/story/scenario";
import { clamp01, easeOutBack, local, smooth, sub } from "@/lib/story/timeline";

export type Clock = { p: number };

// World layout: 16 slots in a row, 4 leader turns; the batch is slots 4..11.
const SLOTS = 16;
const GAP = 1.42;
const BATCH_FIRST = 4;
const slotX = (i: number) => (i - (SLOTS - 1) / 2) * GAP;
const TURN_COLORS = ["#3a4458", "#4f8dff", "#1fd1bd", "#3a4458"];
const TURN_NAMES = ["", "Leader A · 7xKq…9fP2", "Leader B · 4Fhd…Qm1A", ""];
const BUY = new THREE.Color("#7cc4ff");
const SELL = new THREE.Color("#ffa55c");
const PRICE = new THREE.Color("#f6f3ea");
const LEADER_GLOW = { A: new THREE.Color("#4f8dff"), B: new THREE.Color("#1fd1bd") };

/** Which batch slot is being produced during the seal chapter (0..8). */
const cursorAt = (p: number) => local(p, "seal") * 8;

/** 0..1: how far slot i's frame has appeared. */
function frameIn(i: number, p: number): number {
  if (i < BATCH_FIRST) return smooth(sub(local(p, "slot"), i * 0.16, i * 0.16 + 0.18));
  return smooth(sub(local(p, "leader"), 0.1 + (i - BATCH_FIRST) * 0.05, 0.3 + (i - BATCH_FIRST) * 0.05));
}

/** 0..1: how solid (closed into a block) slot i is. */
function solidIn(i: number, p: number): number {
  if (i < BATCH_FIRST) return smooth(sub(local(p, "slot"), i * 0.16 + 0.1, i * 0.16 + 0.32));
  if (i < BATCH_FIRST + 8) {
    const k = i - BATCH_FIRST;
    return smooth(sub(local(p, "block"), 0.08 + k * 0.08, 0.3 + k * 0.08));
  }
  const k = i - BATCH_FIRST - 8;
  return smooth(sub(local(p, "broadcast"), 0.5 + k * 0.1, 0.65 + k * 0.1));
}

const turnOf = (i: number) => Math.floor(i / 4);

function CameraRig({ clock, reduced }: { clock: RefObject<Clock>; reduced: boolean }) {
  const { camera, size } = useThree();
  const keys = useMemo(
    () =>
      [
        [0.0, [-15, 2.6, 12], [-6.5, 0.3, 0]],
        [0.08, [-7, 4.2, 15], [-2.5, 0.6, 0]],
        [0.17, [0, 6.5, 17], [0, 1.2, 0]],
        [0.26, [2.5, 4.2, 12.5], [0, 1, 0]],
        [0.4, [-2.5, 5.5, 11], [0, 1, 0]],
        [0.53, [0, 11, 8], [0, 0.6, 0]],
        [0.63, [9, 2.6, 9.5], [0, 0.6, 0]],
        [0.74, [0, 4.4, 17.5], [0.6, 3.2, 0]],
        [0.86, [1.2, 4, 16.5], [0.9, 3.3, 0]],
        [0.93, [0, 9, 20], [0, 1.5, 0]],
        [1.0, [0, 19, 27], [0, 0, 0]],
      ] as const,
    [],
  );
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const p = clock.current.p;
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const [p0, c0, t0] = keys[i];
    const [p1, c1, t1] = keys[i + 1];
    const t = smooth((p - p0) / (p1 - p0));
    pos.copy(a.fromArray(c0)).lerp(b.fromArray(c1), t);
    look.copy(a.fromArray(t0)).lerp(b.fromArray(t1), t);
    // Portrait screens: pull back so the batch still fits across.
    const aspect = size.width / size.height;
    const pull = aspect < 1 ? 1.25 / aspect : 1.2;
    pos.sub(look).multiplyScalar(pull).add(look);
    if (!reduced) {
      const e = state.clock.elapsedTime;
      pos.add(a.set(Math.sin(e * 0.21) * 0.35, Math.sin(e * 0.17) * 0.2, 0));
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    // Keep the scene clear of the copy: shift it right on wide screens, up on narrow ones.
    const wide = size.width >= 900;
    const pc = camera as THREE.PerspectiveCamera;
    pc.setViewOffset(size.width, size.height, wide ? -size.width * 0.13 : 0, wide ? 0 : size.height * 0.17, size.width, size.height);
  });
  return null;
}

const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));

function Slot({ i, clock }: { i: number; clock: RefObject<Clock> }) {
  const group = useRef<THREE.Group>(null);
  const edges = useRef<THREE.LineBasicMaterial>(null);
  const shell = useRef<THREE.MeshStandardMaterial>(null);
  const inBatch = i >= BATCH_FIRST && i < BATCH_FIRST + 8;
  const color = useMemo(() => new THREE.Color(TURN_COLORS[turnOf(i)]), [i]);
  const white = useMemo(() => new THREE.Color("#ffffff"), []);
  useFrame((state) => {
    const p = clock.current.p;
    const f = frameIn(i, p);
    const s = solidIn(i, p);
    const g = group.current!;
    g.visible = f > 0.001;
    g.scale.setScalar(0.55 + 0.45 * easeOutBack(f));
    // The slot being produced right now pulses.
    const k = i - BATCH_FIRST;
    const cursor = cursorAt(p);
    const active = inBatch && local(p, "seal") > 0 && local(p, "seal") < 1 && Math.floor(cursor) === k;
    const pulse = active ? 0.6 + 0.4 * Math.sin(state.clock.elapsedTime * 9) : 0;
    // Half view: dim the half the current viewer cannot see.
    const v = local(p, "view");
    const viewer = v > 0 && v < 1 ? (v < 0.5 ? 1 : 2) : 0;
    const hidden = viewer && inBatch && turnOf(i) !== viewer ? 1 - 0.8 * smooth(sub(v % 0.5, 0, 0.08) * sub(0.5 - (v % 0.5), 0, 0.08)) : 1;
    // A wave of light runs along the chain when the blocks lock.
    const wave = Math.exp(-Math.pow((local(p, "block") * 14 - i + 2) / 1.2, 2));
    const e = edges.current!;
    e.color.copy(color).lerp(white, Math.max(pulse * 0.6, wave * 0.8));
    e.opacity = (0.25 + 0.75 * f) * hidden * (inBatch || i < BATCH_FIRST ? 1 : 0.55);
    const m = shell.current!;
    m.opacity = (0.06 + 0.9 * s) * hidden;
    m.emissive.copy(color);
    m.emissiveIntensity = 0.08 + 0.35 * s + 1.2 * wave + 0.4 * pulse;
  });
  return (
    <group ref={group} position={[slotX(i), 0, 0]}>
      <lineSegments geometry={edgeGeo}>
        <lineBasicMaterial ref={edges} transparent toneMapped={false} />
      </lineSegments>
      <mesh>
        <boxGeometry args={[0.98, 0.98, 0.98]} />
        <meshStandardMaterial ref={shell} color="#0b111d" metalness={0.65} roughness={0.32} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

function ChainLinks({ clock }: { clock: RefObject<Clock> }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const p = clock.current.p;
    for (let i = 0; i < SLOTS - 1; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const on = Math.min(solidIn(i, p), solidIn(i + 1, p));
      m.visible = on > 0.01;
      m.scale.set(on, 1, 1);
    }
  });
  return (
    <>
      {Array.from({ length: SLOTS - 1 }, (_, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} position={[(slotX(i) + slotX(i + 1)) / 2, 0, 0]}>
          <boxGeometry args={[GAP - 0.98, 0.07, 0.07]} />
          <meshBasicMaterial color="#6f7c96" toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/** The chain so far: blocks already final, fading into the fog on the left. */
function PastChain() {
  const COUNT = 18;
  return (
    <>
      {Array.from({ length: COUNT }, (_, k) => {
        const i = -1 - k;
        const fade = 1 - k / COUNT;
        return (
          <group key={i} position={[slotX(i), 0, 0]}>
            <lineSegments geometry={edgeGeo}>
              <lineBasicMaterial color="#56627c" transparent opacity={0.55 * fade} toneMapped={false} />
            </lineSegments>
            <mesh>
              <boxGeometry args={[0.98, 0.98, 0.98]} />
              <meshStandardMaterial color="#0b111d" metalness={0.65} roughness={0.32} emissive="#3a4458" emissiveIntensity={0.35} />
            </mesh>
            <mesh position={[GAP / 2, 0, 0]}>
              <boxGeometry args={[GAP - 0.98, 0.07, 0.07]} />
              <meshBasicMaterial color="#6f7c96" toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

function Leaders({ clock }: { clock: RefObject<Clock> }) {
  const gems = useRef<(THREE.Mesh | null)[]>([]);
  const cones = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  useFrame((state) => {
    const p = clock.current.p;
    const appear = smooth(sub(local(p, "leader"), 0.05, 0.4));
    const seal = local(p, "seal");
    const cursor = cursorAt(p);
    const v = local(p, "view");
    for (let t = 0; t < 4; t++) {
      const gem = gems.current[t];
      if (gem) {
        gem.rotation.y = state.clock.elapsedTime * 0.8 + t;
        gem.scale.setScalar((t === 1 || t === 2 ? 1 : 0.6) * (0.001 + appear) * (1 - smooth(sub(local(p, "reveal"), 0, 0.25))));
      }
      // A leader's light is on while it produces its slots, and while it "looks" in the half view.
      let on = 0;
      if (t === 1 || t === 2) {
        const mine = t === 1 ? cursor < 4 : cursor >= 4;
        if (seal > 0 && seal < 1 && mine) on = 1;
        if (v > 0 && v < 1 && (v < 0.5 ? t === 1 : t === 2)) on = 1;
        const intro = local(p, "leader");
        if (intro > 0.4 && intro < 1 && (intro < 0.7 ? t === 1 : t === 2)) on = 1;
      }
      const c = cones.current[t];
      if (c) c.opacity = THREE.MathUtils.damp(c.opacity, on * 0.07, 6, 1 / 60);
      const l = labels.current[t];
      if (l) l.style.opacity = String(appear * (on ? 1 : 0.55) * (1 - smooth(local(p, "block") * 2)));
    }
  });
  return (
    <>
      {[0, 1, 2, 3].map((t) => {
        const x = (slotX(t * 4) + slotX(t * 4 + 3)) / 2;
        const color = TURN_COLORS[t];
        return (
          <group key={t} position={[x, 0, 0]}>
            <mesh ref={(m) => void (gems.current[t] = m)} position={[0, 3.8, 0]} scale={0.001}>
              <octahedronGeometry args={[0.34]} />
              <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(t === 1 || t === 2 ? 2.2 : 0.8)} toneMapped={false} />
            </mesh>
            <mesh position={[0, 2.15, 0]}>
              <coneGeometry args={[2.9, 3.3, 48, 1, true]} />
              <meshBasicMaterial
                ref={(m) => void (cones.current[t] = m)}
                color={color}
                transparent
                opacity={0}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            {TURN_NAMES[t] && (
              <Html position={[0, 4.45, 0]} center zIndexRange={[10, 0]}>
                <div
                  ref={(d) => void (labels.current[t] = d)}
                  className="pointer-events-none whitespace-nowrap font-mono text-[11px] tracking-wide text-text/90"
                  style={{ opacity: 0 }}
                >
                  <span className="mr-1.5 inline-block size-1.5 rounded-full align-middle" style={{ background: color }} />
                  {TURN_NAMES[t]}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </>
  );
}

function BatchCapsule({ clock }: { clock: RefObject<Clock> }) {
  const group = useRef<THREE.Group>(null);
  const mat = useRef<THREE.LineBasicMaterial>(null);
  const label = useRef<HTMLDivElement>(null);
  useFrame(() => {
    const p = clock.current.p;
    const a = smooth(sub(local(p, "batch"), 0.05, 0.55));
    const gone = smooth(sub(local(p, "block"), 0.7, 1));
    const g = group.current!;
    g.visible = a > 0.001 && gone < 0.999;
    g.scale.set(Math.max(0.001, a) * 8 * GAP + 0.1, 1.5, 1.5);
    mat.current!.opacity = 0.9 * a * (1 - gone);
    if (label.current) label.current.style.opacity = String(smooth(sub(local(p, "batch"), 0.4, 0.8)) * (1 - smooth(sub(local(p, "seal"), 0.2, 0.4))));
  });
  return (
    <>
      <group ref={group} position={[(slotX(4) + slotX(11)) / 2, 0, 0]}>
        <lineSegments geometry={edgeGeo}>
          <lineBasicMaterial ref={mat} color="#f6f3ea" transparent toneMapped={false} />
        </lineSegments>
      </group>
      <Html position={[0, -1.35, 0]} center zIndexRange={[10, 0]}>
        <div ref={label} className="pointer-events-none whitespace-nowrap font-mono text-[11px] text-price/80" style={{ opacity: 0 }}>
          batch #39 056 · 8 slots · 2 leader turns
        </div>
      </Html>
    </>
  );
}

function Orders({ clock, scenario }: { clock: RefObject<Clock>; scenario: Scenario }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = scenario.orders.length;
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const priceLabel = useRef<HTMLDivElement>(null);
  const bar = useRef<THREE.Mesh>(null);
  const barMat = useRef<THREE.MeshBasicMaterial>(null);
  const span = Number(scenario.maxLimit - scenario.minLimit) || 1;
  const priceY = (limit: bigint) => 2.1 + (Number(limit - scenario.minLimit) / span) * 3.4;
  const matched = useMemo(() => {
    // Settled order: buys in the front row, sells in the back, each spread across the batch.
    const out = new Map<number, number>();
    for (const side of ["buy", "sell"] as const) {
      const ids = scenario.orders.filter((o) => o.matched && o.side === side).map((o) => o.id);
      ids.forEach((id, k) => out.set(id, ids.length > 1 ? k / (ids.length - 1) : 0.5));
    }
    return out;
  }, [scenario]);
  const from = useMemo(() => new THREE.Vector3(), []);
  const to = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const p = clock.current.p;
    const m = mesh.current!;
    const sealT = local(p, "seal");
    const reveal = local(p, "reveal");
    const settle = local(p, "settle");
    const broadcast = local(p, "broadcast");
    const v = local(p, "view");
    const viewer = v > 0 && v < 1 ? (v < 0.5 ? "A" : "B") : null;
    const viewDim = smooth(sub(v % 0.5, 0, 0.08) * sub(0.5 - (v % 0.5), 0, 0.08));
    const clearY = priceY(scenario.price);
    const e = state.clock.elapsedTime;
    for (const o of scenario.orders) {
      // 1. Fall into its slot when it arrives.
      const land = smooth(sub(sealT, o.arrive * 0.97, o.arrive * 0.97 + 0.05));
      const x0 = slotX(BATCH_FIRST + o.slot);
      const cell = o.k % 9;
      const inside = from.set(x0 + ((cell % 3) - 1) * 0.27, -0.35 + Math.floor(o.k / 9) * 0.25, (Math.floor(cell / 3) - 1) * 0.27);
      let y = inside.y + (1 - easeOutBack(land)) * 5.5;
      let x = inside.x;
      let z = inside.z;
      let scale = land > 0 ? 1 : 0;
      // 2. Reveal: burst out of the block up to its limit price.
      const r = smooth(sub(reveal, 0.1 + (o.id / n) * 0.45, 0.35 + (o.id / n) * 0.45));
      to.set(x0 + ((o.id % 5) - 2) * 0.17, priceY(o.limit), o.side === "buy" ? 0.55 : -0.55);
      x += (to.x - x) * r;
      z += (to.z - z) * r;
      y += (to.y - y) * r + Math.sin(r * Math.PI) * 0.8;
      // 3. Settle: matched orders snap onto one price line; the rest drop away.
      const s = smooth(sub(settle, 0.25 + (o.id / n) * 0.25, 0.5 + (o.id / n) * 0.25));
      if (o.matched) {
        const k = matched.get(o.id) ?? 0.5;
        x += (slotX(4) - 0.4 + k * (slotX(11) - slotX(4) + 0.8) - x) * s;
        y += (clearY - y) * s;
        z += ((o.side === "buy" ? 0.32 : -0.32) - z) * s;
      } else {
        y -= s * s * 6;
        scale *= 1 - s;
      }
      tmp.position.set(x, y, z);
      tmp.rotation.set(r * Math.PI * (1 - s), r * Math.PI * 0.5 * (1 - s), 0);
      const size = 0.17 + Number(o.size) * 0.012;
      tmp.scale.setScalar(scale * size * (o.matched ? 1 + s * 0.15 : 1));
      tmp.updateMatrix();
      m.setMatrixAt(o.id, tmp.matrix);
      // Colour: sealed = dim leader glow, revealed = side colour, settled = price light.
      col.copy(LEADER_GLOW[o.leader]).multiplyScalar(0.55 + 0.25 * Math.sin(e * 3 + o.id));
      col.lerp(o.side === "buy" ? BUY : SELL, r).multiplyScalar(1 + r * 0.9);
      if (o.matched) col.lerp(PRICE, s).multiplyScalar(1 + s * (0.25 + 0.3 * Math.sin(e * 4 - x)) + broadcast * 0.4);
      if (viewer && viewer !== o.leader) col.multiplyScalar(1 - 0.9 * viewDim);
      m.setColorAt(o.id, col);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    // The clearing bar sweeps down to the price, then holds.
    const bIn = smooth(sub(settle, 0.02, 0.3));
    const b = bar.current!;
    b.visible = bIn > 0.001;
    b.position.y = clearY + (1 - bIn) * 3;
    b.scale.x = bIn;
    barMat.current!.color.copy(PRICE).multiplyScalar(0.75 + 0.35 * Math.sin(e * 3) * broadcast);
    if (priceLabel.current) priceLabel.current.style.opacity = String(smooth(sub(settle, 0.55, 0.75)) * (1 - smooth(sub(broadcast, 0.5, 0.8))));
  });

  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh ref={bar} position={[0, 0, 0]}>
        <boxGeometry args={[8 * GAP + 1.6, 0.018, 1.3]} />
        <meshBasicMaterial ref={barMat} toneMapped={false} transparent opacity={0.6} />
      </mesh>
      <Html position={[0, priceY(scenario.price) + 0.75, 0]} center zIndexRange={[10, 0]}>
        <div ref={priceLabel} className="pointer-events-none whitespace-nowrap font-mono text-price" style={{ opacity: 0 }}>
          <span className="text-2xl font-medium">{formatPrice(scenario.price)}</span>
          <span className="ml-2 text-[10px] text-muted">USDC / SOL</span>
        </div>
      </Html>
    </>
  );
}

function Broadcast({ clock }: { clock: RefObject<Clock> }) {
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const points = useRef<THREE.Points>(null);
  const COUNT = 1400;
  const { positions, radii } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3);
    const radii = new Float32Array(COUNT);
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < COUNT; i++) {
      const rad = 9 + Math.sqrt(r()) * 42;
      const a = r() * Math.PI * 2;
      positions.set([Math.cos(a) * rad, -0.6 + (r() - 0.5) * 0.4, Math.sin(a) * rad], i * 3);
      radii[i] = rad;
    }
    return { positions, radii };
  }, []);
  const colors = useMemo(() => new Float32Array(COUNT * 3), []);
  useFrame(() => {
    const b = local(clock.current.p, "broadcast");
    const wave = smooth(sub(b, 0.05, 0.85)) * 56;
    for (let k = 0; k < 3; k++) {
      const m = rings.current[k];
      if (!m) continue;
      const rk = wave - k * 3.5;
      m.visible = rk > 0.2 && b < 1;
      m.scale.setScalar(Math.max(0.01, rk));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - clamp01(rk / 56)) * (b > 0 ? 1 : 0);
    }
    const pts = points.current!;
    const appear = smooth(sub(b, 0, 0.15));
    const attr = pts.geometry.getAttribute("color") as THREE.BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      const d = wave - radii[i];
      const lit = (d > 0 ? 0.35 + 1.8 * Math.exp(-d * 0.35) : 0.12) * appear;
      attr.setXYZ(i, lit * 0.55, lit * 0.85, lit);
    }
    attr.needsUpdate = true;
    pts.visible = appear > 0.001;
  });
  return (
    <>
      {[0, 1, 2].map((k) => (
        <mesh key={k} ref={(m) => void (rings.current[k] = m)} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
          <ringGeometry args={[0.985, 1, 128]} />
          <meshBasicMaterial color="#f6f3ea" transparent toneMapped={false} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <points ref={points}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.3} vertexColors toneMapped={false} transparent depthWrite={false} />
      </points>
    </>
  );
}

export function Scene({ target, scenario, reduced }: { target: RefObject<number>; scenario: Scenario; reduced: boolean }) {
  const clock = useRef<Clock>({ p: 0 });
  // Ease the scroll position so the film glides instead of stepping.
  useFrame((_, dt) => {
    clock.current.p = reduced ? target.current : THREE.MathUtils.damp(clock.current.p, target.current, 5, Math.min(dt, 0.1));
  }, -1);
  return (
    <>
      <color attach="background" args={["#04060b"]} />
      <fog attach="fog" args={["#04060b", 22, 70]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[6, 10, 8]} intensity={1.4} />
      <pointLight position={[slotX(5), 3, 2]} color="#4f8dff" intensity={18} distance={9} />
      <pointLight position={[slotX(10), 3, 2]} color="#1fd1bd" intensity={18} distance={9} />
      <CameraRig clock={clock} reduced={reduced} />
      <Grid
        position={[0, -0.52, 0]}
        infiniteGrid
        cellSize={GAP / 2}
        sectionSize={GAP * 4}
        cellThickness={0.6}
        sectionThickness={1}
        cellColor="#0f1626"
        sectionColor="#1b2a48"
        fadeDistance={46}
        fadeStrength={1.6}
      />
      {Array.from({ length: SLOTS }, (_, i) => (
        <Slot key={i} i={i} clock={clock} />
      ))}
      <PastChain />
      <ChainLinks clock={clock} />
      {!reduced && <Sparkles count={140} scale={[46, 10, 24]} position={[0, 3, 0]} size={2.2} speed={0.25} opacity={0.35} color="#9fb7ff" />}
      <Leaders clock={clock} />
      <BatchCapsule clock={clock} />
      <Orders clock={clock} scenario={scenario} />
      <Broadcast clock={clock} />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={1.15} luminanceThreshold={0.32} luminanceSmoothing={0.25} radius={0.75} />
        <Vignette offset={0.28} darkness={0.72} />
        <Noise opacity={0.035} />
      </EffectComposer>
    </>
  );
}
