"use client";

// The hero's 3D: real slots from the feed, one block each, flowing left as the
// chain advances. Colour = leader turn; hollow = skipped. Under the blocks, each
// batch's commit window (k from each of two leaders) and its reveal.
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { DEFAULT_SCHEDULE as S, batchById, targetBatch, turnOf } from "@/lib/batch";
import { shortAddress, type FeedSlot } from "@/lib/feed/window";

const GAP = 1.32;
const A = new THREE.Color("#4f8dff");
const B = new THREE.Color("#1fd1bd");
const colorOf = (slot: bigint) => (turnOf(S, slot) % 2n === 0n ? A : B);
const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));

function Block({ slot, x, head, skipped }: { slot: bigint; x: number; head: boolean; skipped: boolean }) {
  const group = useRef<THREE.Group>(null);
  const shell = useRef<THREE.MeshStandardMaterial>(null);
  const color = colorOf(slot);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    // New blocks grow in; the head block glows, then settles.
    const s = g.scale.x + (1 - g.scale.x) * Math.min(1, dt * 7);
    g.scale.setScalar(s);
    const m = shell.current;
    if (m) m.emissiveIntensity += ((head ? 0.9 : 0.22) - m.emissiveIntensity) * Math.min(1, dt * 3);
  });
  return (
    <group ref={group} position={[x, 0, 0]} scale={0.35}>
      <lineSegments geometry={edgeGeo}>
        <lineBasicMaterial color={color} transparent opacity={skipped ? 0.45 : 0.9} toneMapped={false} />
      </lineSegments>
      {!skipped && (
        <mesh>
          <boxGeometry args={[0.96, 0.96, 0.96]} />
          <meshStandardMaterial
            ref={shell}
            color="#0b111d"
            emissive={color}
            emissiveIntensity={0.9}
            metalness={0.6}
            roughness={0.35}
          />
        </mesh>
      )}
    </group>
  );
}

/** A flat bar on the floor spanning [from, to) slots, split into its two leaders' halves. */
function WindowBar({ from, to, y, h, open, cur }: { from: bigint; to: bigint; y: number; h: number; open: boolean; cur: bigint }) {
  const parts: { x0: number; x1: number; color: THREE.Color }[] = [];
  let s = from;
  while (s < to) {
    const end = (turnOf(S, s) + 1n) * BigInt(S.leaderSpan);
    const e = end < to ? end : to;
    parts.push({ x0: Number(s - cur) * GAP - 0.5, x1: Number(e - 1n - cur) * GAP + 0.5, color: colorOf(s) });
    s = e;
  }
  return (
    <>
      {parts.map((p, i) => (
        <mesh key={i} position={[(p.x0 + p.x1) / 2, y, 0.62]}>
          <boxGeometry args={[p.x1 - p.x0, h, 0.04]} />
          <meshBasicMaterial color={p.color} transparent opacity={open ? 0.95 : 0.28} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/**
 * A leader: a gem above its turn's four slots, shining a cone of light down on
 * them while it is producing. Past leaders dim and their light goes out.
 */
function LeaderGem({ x, color, active, name, reduced }: { x: number; color: THREE.Color; active: boolean; name: string; reduced: boolean }) {
  const gem = useRef<THREE.Mesh>(null);
  const cone = useRef<THREE.MeshBasicMaterial>(null);
  const label = useRef<HTMLDivElement>(null);
  const glow = useMemo(() => color.clone().multiplyScalar(2.2), [color]);
  useFrame((state, dt) => {
    const k = Math.min(1, dt * 4);
    const g = gem.current;
    if (g) {
      const t = reduced ? 0 : state.clock.elapsedTime;
      g.rotation.y = t * 0.9 + x;
      g.position.y = 2.75 + (active && !reduced ? Math.sin(t * 2.2) * 0.08 : 0);
      const target = active ? 1 : 0.55;
      g.scale.setScalar(g.scale.x + (target - g.scale.x) * k);
    }
    const c = cone.current;
    if (c) c.opacity += ((active ? 0.055 : 0) - c.opacity) * k;
    const l = label.current;
    if (l) l.style.opacity = active ? "1" : "0.45";
  });
  return (
    <group position={[x, 0, 0]}>
      <mesh ref={gem} position={[0, 2.75, 0]} scale={0.01}>
        <octahedronGeometry args={[0.3]} />
        <meshBasicMaterial color={active ? glow : color} toneMapped={false} />
      </mesh>
      {/* Cone from the gem down over the turn's four slots. */}
      <mesh position={[0, 1.55, 0]}>
        <coneGeometry args={[2.55, 2.4, 48, 1, true]} />
        <meshBasicMaterial ref={cone} color={color} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Html position={[0, 3.35, 0]} center zIndexRange={[5, 0]}>
        <div ref={label} className="pointer-events-none whitespace-nowrap font-mono text-[10px] tracking-wide text-text/90">
          {name}
        </div>
      </Html>
    </group>
  );
}

function Rig({ reduced }: { reduced: boolean }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const wide = size.width >= 768;
    // Push the chain's head right of centre on desktop, below the copy on mobile.
    if (!wide) cam.setViewOffset(size.width, size.height, 0, -size.height * 0.2, size.width, size.height);
    cam.updateProjectionMatrix();
    return () => {
      cam.clearViewOffset();
      cam.updateProjectionMatrix();
    };
  }, [camera, size]);
  useFrame((state) => {
    const t = reduced ? 0 : state.clock.elapsedTime;
    const aspect = size.width / size.height;
    const pull = aspect < 1 ? 1.7 : 1;
    camera.position.set(2.2 + Math.sin(t * 0.13) * 0.5, (3.6 + Math.sin(t * 0.17) * 0.2) * pull, 17 * pull);
    camera.lookAt(aspect < 1 ? -3 : -5, -0.4, 0);
  });
  return null;
}

export function HeroChain({ slots, reduced }: { slots: FeedSlot[]; reduced: boolean }) {
  const track = useRef<THREE.Group>(null);
  const last = useRef<bigint | null>(null);
  const cur = slots.length ? slots[slots.length - 1].slot : null;

  // Positions are relative to the newest slot, so each new slot jumps the row
  // left by its step; the track then glides back to cover the jump.
  useFrame((_, dt) => {
    const g = track.current;
    if (!g || cur === null) return;
    if (last.current !== null && cur !== last.current) {
      const step = Math.min(8, Number(cur - last.current));
      if (!reduced) g.position.x += step * GAP;
    }
    last.current = cur;
    g.position.x += (0 - g.position.x) * Math.min(1, dt * 5);
  });

  const bars = useMemo(() => {
    if (cur === null || !slots.length) return [];
    const first = slots[0].slot;
    const open = targetBatch(S, cur).id;
    const out: { id: bigint; from: bigint; to: bigint; revealTo: bigint; open: boolean }[] = [];
    for (let id = turnOf(S, first); id <= open; id++) {
      const b = batchById(S, id);
      const from = b.commitStart < first ? first : b.commitStart;
      const to = b.commitEnd > cur + 1n ? cur + 1n : b.commitEnd;
      if (to <= from) continue;
      const revealTo = b.revealEnd > cur + 1n ? cur + 1n : b.revealEnd;
      out.push({ id, from, to, revealTo, open: id === open });
    }
    return out;
  }, [slots, cur]);

  // One gem per leader turn that has a slot on screen; the current turn is lit.
  const leaders = useMemo(() => {
    if (cur === null || !slots.length) return [];
    const span = BigInt(S.leaderSpan);
    const now = turnOf(S, cur);
    const out: { turn: bigint; x: number; name: string }[] = [];
    for (let t = turnOf(S, slots[0].slot); t <= now; t++) {
      const who = slots.find((s) => turnOf(S, s.slot) === t)?.leader ?? "";
      out.push({ turn: t, x: (Number(t * span - cur) + (S.leaderSpan - 1) / 2) * GAP, name: who ? shortAddress(who) : "" });
    }
    return out;
  }, [slots, cur]);

  return (
    <>
      <fog attach="fog" args={["#04060b", 12, 34]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 8, 6]} intensity={1.1} />
      <pointLight position={[1.5, 2, 3]} intensity={18} color="#4f8dff" distance={12} />
      <Rig reduced={reduced} />
      <group ref={track}>
        {cur !== null &&
          slots.map((s) => (
            <Block key={String(s.slot)} slot={s.slot} x={Number(s.slot - cur) * GAP} head={s.slot === cur} skipped={s.skipped} />
          ))}
        {cur !== null &&
          leaders.map((l) => (
            <LeaderGem key={String(l.turn)} x={l.x} color={colorOf(l.turn * BigInt(S.leaderSpan))} active={l.turn === turnOf(S, cur)} name={l.name} reduced={reduced} />
          ))}
        {cur !== null &&
          bars.map((b) => (
            <group key={String(b.id)}>
              <WindowBar from={b.from} to={b.to} y={-0.86} h={0.07} open={b.open} cur={cur} />
              {b.revealTo > b.to && <WindowBar from={b.to} to={b.revealTo} y={-1.02} h={0.025} open={false} cur={cur} />}
            </group>
          ))}
      </group>
      <gridHelper args={[60, 60, "#111827", "#0a0f19"]} position={[0, -1.3, 0]} />
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.9} luminanceThreshold={0.3} mipmapBlur />
        <Vignette eskil={false} offset={0.25} darkness={0.85} />
      </EffectComposer>
    </>
  );
}
