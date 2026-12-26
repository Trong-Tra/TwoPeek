"use client";

// One batch, told with three objects: two jars (one per leader) fill with
// orders, a padlock shuts on them, and a balance scale settles level. The
// orders are the thread between them. Everything follows one clock.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { palette } from "@/lib/palette";
import { rng } from "@/lib/rng";
import type { Scenario } from "@/lib/story/scenario";
import { packRound } from "@/lib/story/pack";
import { jarGlass } from "./glass";
import { Studio, VIEW_H, type SceneProps } from "./Studio";
import { darkness, keys, lerp, ramp } from "./timeline";

export type LabelId = "a" | "b";
/** Moves a DOM label to a point on the stage, in pixels. */
export type PlaceLabel = (id: LabelId, x: number, y: number) => void;
type BatchProps = SceneProps & { scenario: Scenario; youId: number; place: PlaceLabel };

const JAR_R = 0.95;
const JAR_H = 1.9;
const PAN_R = 0.92;
const ARM = 1.95;
const HANG = 1.75;
/** Middle of a lock half, from the seam. */
const HALF_X = 0.69;
const STEEL = palette.steel;
const V = (x: number, y: number) => new THREE.Vector2(x, y);
const radius = (size: bigint) => 0.1 + Math.cbrt(Number(size)) * 0.055;

/** Outline points turned into a smooth solid of revolution. */
const lathe = (pts: THREE.Vector2[]) => new THREE.LatheGeometry(pts, 56);
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 8) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = lerp(a0, a1, i / n);
    return V(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  });

function shapes() {
  const Q = Math.PI / 2;
  const [R, H, W] = [JAR_R, JAR_H, 0.07];
  const jar = lathe([V(0, 0), ...arc(R - 0.2, 0.2, 0.2, -Q, 0), ...arc(R - W / 2, H, W / 2, 0, Math.PI), ...arc(R - W - 0.15, 0.22, 0.15, 0, -Q), V(0, 0.07)]);
  const lid = lathe([V(0, 0), V(R - 0.02, 0), ...arc(R + 0.02, 0.06, 0.06, -Q, 0, 5), ...arc(R - 0.04, 0.2, 0.12, 0, Q), V(0.24, 0.32), ...arc(0.16, 0.42, 0.12, -Q, Q), V(0, 0.54)]);
  const pan = lathe([V(0, -0.2), ...arc(PAN_R - 0.32, 0.12, 0.32, -Q, 0), ...arc(PAN_R + 0.02, 0.15, 0.05, Math.PI, 0, 6), ...arc(PAN_R - 0.32, 0.17, 0.3, 0, -Q), V(0, -0.13)]);
  const foot = lathe([V(0, 0), V(1.0, 0), ...arc(1.0, 0.09, 0.09, -Q, Q), V(0.42, 0.24), ...arc(0.42, 0.56, 0.32, -Q, -Math.PI, 8), V(0.1, 0.6)]);

  const half = new THREE.Shape();
  const [w, h, c] = [1.2, 1.9, 0.34];
  half.moveTo(0, -h / 2);
  half.lineTo(w - c, -h / 2);
  half.quadraticCurveTo(w, -h / 2, w, -h / 2 + c);
  half.lineTo(w, h / 2 - c);
  half.quadraticCurveTo(w, h / 2, w - c, h / 2);
  half.lineTo(0, h / 2);
  const body = new THREE.ExtrudeGeometry(half, { depth: 0.62, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 5, curveSegments: 10 });
  body.translate(0.09, 0, -0.31);

  const hole = new THREE.Shape();
  hole.absarc(0, 0.12, 0.2, -0.95, Math.PI + 0.95, false);
  hole.lineTo(-0.2, -0.46);
  hole.lineTo(0.2, -0.46);
  const keyhole = new THREE.ExtrudeGeometry(hole, { depth: 0.02, bevelEnabled: false, curveSegments: 24 });

  const bow = new THREE.CurvePath<THREE.Vector3>();
  const r = 0.72;
  const top = 0.75;
  bow.add(new THREE.LineCurve3(new THREE.Vector3(-r, -0.9, 0), new THREE.Vector3(-r, top, 0)));
  const over = Array.from({ length: 25 }, (_, i) => new THREE.Vector3(-Math.cos((i / 24) * Math.PI) * r, top + Math.sin((i / 24) * Math.PI) * r, 0));
  bow.add(new THREE.CatmullRomCurve3(over));
  bow.add(new THREE.LineCurve3(new THREE.Vector3(r, top, 0), new THREE.Vector3(r, -0.3, 0)));
  const shackle = new THREE.TubeGeometry(bow as unknown as THREE.Curve<THREE.Vector3>, 90, 0.17, 18);
  const bar = new RoundedBoxGeometry(ARM * 2 + 0.24, 0.2, 0.24, 4, 0.1);
  return { jar, lid, pan, foot, body, keyhole, shackle, bar };
}

function buildOrders(s: Scenario, youId: number) {
  const r = rng(11);
  const jar = new Map<number, THREE.Vector3>();
  const pan = new Map<number, THREE.Vector3>();
  const pack = (into: typeof jar, list: Scenario["orders"], room: number, seed: number) =>
    packRound(list.map((o) => radius(o.size)), room, seed).forEach((h, i) => into.set(list[i].id, new THREE.Vector3(h.x, h.y, h.z)));
  pack(jar, s.orders.filter((o) => o.leader === "A"), JAR_R - 0.1, 7);
  pack(jar, s.orders.filter((o) => o.leader === "B"), JAR_R - 0.1, 8);
  // Your jar is turned so that your order faces the camera.
  const yours = jar.get(youId);
  if (yours) {
    const turn = -Math.atan2(yours.x, yours.z);
    const mine = s.orders.find((o) => o.id === youId)?.leader;
    s.orders.filter((o) => o.leader === mine).forEach((o) => jar.get(o.id)?.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn));
  }
  // What was bought equals what was sold, so the two pans really do balance.
  pack(pan, s.orders.filter((o) => o.matched && o.side === "buy"), PAN_R - 0.12, 9);
  pack(pan, s.orders.filter((o) => o.matched && o.side === "sell"), PAN_R - 0.12, 10);
  return s.orders.map((o) => ({
    r: radius(o.size),
    a: o.leader === "A",
    buy: o.side === "buy",
    you: o.id === youId,
    arrive: o.arrive,
    jar: jar.get(o.id)!,
    pan: pan.get(o.id) ?? null,
    from: new THREE.Vector3((r() - 0.5) * 1.1, 5.2 + r() * 1.5, (r() - 0.5) * 0.8),
    late: r(),
  }));
}

function Story({ p, scenario, youId, place, still }: BatchProps) {
  const { size, camera } = useThree();
  const g = useMemo(() => shapes(), []);
  const orders = useMemo(() => buildOrders(scenario, youId), [scenario, youId]);
  const jars = useRef<(THREE.Group | null)[]>([]);
  const lids = useRef<(THREE.Mesh | null)[]>([]);
  const lock = useRef<THREE.Group>(null);
  const halves = useRef<(THREE.Mesh | null)[]>([]);
  const keyhole = useRef<THREE.Mesh>(null);
  const shackle = useRef<THREE.Mesh>(null);
  const scale = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Group>(null);
  const pans = useRef<(THREE.Group | null)[]>([]);
  const balls = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), a: new THREE.Vector3(), b: new THREE.Vector3(), o: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion() }),
    [],
  );
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g]);
  useEffect(() => {
    const c = new THREE.Color();
    orders.forEach((o, i) => balls.current?.setColorAt(i, c.set(o.you ? palette.you : "#ffffff")));
    if (balls.current?.instanceColor) balls.current.instanceColor.needsUpdate = true;
  }, [orders]);

  useFrame((state) => {
    const [K, H, N, S, B, O] = [lock.current, shackle.current, keyhole.current, scale.current, beam.current, balls.current];
    const [JA, JB] = jars.current;
    const [PA, PB] = pans.current;
    if (!K || !H || !N || !S || !B || !O || !JA || !JB || !PA || !PB) return;
    const x = p.get();
    const t = still ? 0 : state.clock.elapsedTime;
    const viewW = (VIEW_H * size.width) / size.height;
    const wide = viewW > 8.5;
    const fit = Math.min(1, viewW / 5.4);

    // 1. Two jars. Lids drop once every order is in, then the pair lifts to the
    // centre and each jar condenses into its own half of the lock.
    const lockY = wide ? 0.05 : -0.1;
    const lift = ramp(x, 0.34, 0.425);
    const melt = ramp(x, 0.41, 0.475);
    const jarS = lerp(1.18, 0.98, lift) * (1 - melt) * fit;
    const jarX = lerp(1.38, 1.2, lift) * fit;
    [JA, JB].forEach((J, i) => {
      const side = i ? 1 : -1;
      const float = Math.sin(t * 0.8 + i * 1.4) * 0.05;
      J.position.set(side * jarX, lerp(wide ? -2.2 : -2.0, lockY - (JAR_H / 2) * jarS, lift) + float, lerp(0, 0.4, lift));
      J.scale.setScalar(Math.max(jarS, 1e-4));
      J.rotation.set(lerp(0.2, 0, lift), 0, side * -0.05 * (1 - lift) + Math.sin(t * 0.5 + i) * 0.02);
      J.visible = melt < 1;
      const drop = ramp(x, 0.255 + i * 0.012, 0.312 + i * 0.012);
      const lid = lids.current[i];
      if (lid) {
        // Slides in from its own side, clear of the headline.
        lid.position.set(side * (1 - drop) * (wide ? 6.5 : 3), JAR_H + Math.sin(Math.min(1, (1 - drop) * 1.6) * Math.PI * 0.5) * 0.7, 0);
        lid.rotation.set(0, (1 - drop) * 5, side * -(1 - drop) * 0.5);
        lid.visible = drop > 0;
      }
    });

    // 2. The padlock: its halves grow where the jars were, meet, and the shackle
    // comes down and snaps shut. Later it opens and the halves part like doors.
    const lockS = (wide ? 0.95 : 1.12) * fit;
    const grow = ramp(x, 0.365, 0.44);
    const meet = ramp(x, 0.43, 0.49);
    const part = ramp(x, 0.635, 0.77);
    const shut = ramp(x, 0.495, 0.515) - ramp(x, 0.595, 0.63);
    const jolt = Math.exp(-Math.pow((x - 0.517) / 0.006, 2)) * 0.1;
    K.visible = grow > 0 && part < 1;
    K.position.set(0, lockY - jolt + Math.sin(t * 0.7) * 0.05, 0.4);
    K.scale.setScalar(lockS);
    K.rotation.set(0.05 + Math.sin(t * 0.6) * 0.03, keys(x, [[0.42, 0], [0.5, 0.26], [0.6, -0.2], [0.68, 0]]) + Math.sin(t * 0.4) * 0.05, 0);
    halves.current.forEach((h, i) => {
      if (!h) return;
      const side = i ? 1 : -1;
      const apart = lerp(jarX / lockS - HALF_X, 0, meet) + (part * (viewW * 0.5 + 2)) / lockS;
      h.position.x = side * (apart + HALF_X * (1 - grow));
      h.scale.set(side * Math.max(grow, 1e-4), Math.max(grow, 1e-4), Math.max(grow, 1e-4));
    });
    N.scale.setScalar(Math.max(ramp(x, 0.475, 0.505) - ramp(x, 0.605, 0.64), 1e-4));
    H.position.y = 0.95 + (1 - shut) * 0.62 + (1 - ramp(x, 0.415, 0.495)) * 5 + ramp(x, 0.625, 0.73) * 6;

    // 3. The scale: swings as the orders land, then rests level.
    const up = ramp(x, 0.65, 0.8);
    S.visible = up > 0;
    S.position.set(wide ? viewW * 0.075 : 0, lerp(-9, wide ? -2.45 : -1.65, up), 0);
    S.scale.setScalar((wide ? 0.98 : 0.88) * fit);
    S.rotation.y = lerp(-0.9, 0, ramp(x, 0.65, 0.88)) + Math.sin(t * 0.35) * 0.05;
    const swing = Math.max(0, x - 0.8);
    B.rotation.z = ramp(x, 0.78, 0.83) * Math.cos(swing * 58) * Math.exp(-swing * 15) * 0.3 * (1 - ramp(x, 0.93, 0.985)) + Math.sin(t * 0.9) * 0.006;
    S.updateMatrixWorld(true);
    [PA, PB].forEach((P, i) => {
      const side = i ? 1 : -1;
      P.position.set(side * ARM * Math.cos(B.rotation.z), B.position.y + side * ARM * Math.sin(B.rotation.z) - HANG, 0);
    });
    S.updateMatrixWorld(true);
    JA.updateMatrixWorld(true);
    JB.updateMatrixWorld(true);

    orders.forEach((q, i) => {
      const J = q.a ? JA : JB;
      const out = tmp.o;
      let k = J.scale.x;
      const start = 0.01 + q.arrive * 0.19;
      const fall = Math.min(1, Math.max(0, (x - start) / 0.075));
      // Falls like a dropped ball, then a small bounce.
      const drop = fall < 0.75 ? Math.pow(fall / 0.75, 2) : 1 - Math.sin(((fall - 0.75) / 0.25) * Math.PI) * 0.045;
      J.localToWorld(out.copy(q.jar));
      if (fall < 1) {
        J.localToWorld(tmp.a.set(q.from.x * 0.5, q.from.y, q.from.z * 0.5));
        out.set(lerp(tmp.a.x, out.x, fall), lerp(tmp.a.y, out.y, drop), lerp(tmp.a.z, out.z, fall));
        if (fall <= 0) k = 0;
      }
      if (x > 0.56) {
        // The orders wait inside the lock, and flow out as it opens.
        const go = 0.68 + q.late * 0.07;
        const fly = ramp(x, go, go + 0.16);
        const from = tmp.a.set((q.a ? -1 : 1) * 0.6 + q.jar.x * 0.4, (q.jar.y - 0.55) * 0.8, q.jar.z * 0.08).multiplyScalar(lockS).add(K.position);
        const held = (ramp(x, 0.6, 0.64) * 0.5 + ramp(x, 0.65, 0.72) * 0.35) * lockS;
        if (q.pan) {
          (q.buy ? PA : PB).localToWorld(tmp.b.copy(q.pan));
          out.set(lerp(from.x, tmp.b.x, fly), lerp(from.y, tmp.b.y, fly * fly) + Math.sin(fly * Math.PI) * 1.9, lerp(from.z, tmp.b.z, fly) + Math.sin(fly * Math.PI) * 0.9);
          k = lerp(held, S.scale.x * 0.9, fly);
        } else {
          // Unfilled orders drop away.
          out.set(from.x + (q.late - 0.5) * 6 * fly, from.y + Math.sin(fly * Math.PI) * 1.4 - fly * fly * 7, 0.6);
          k = held * (1 - ramp(fly, 0.6, 1));
        }
      }
      tmp.m.compose(out, tmp.q, tmp.s.setScalar(Math.max(q.r * k, 1e-4)));
      O.setMatrixAt(i, tmp.m);
    });
    O.instanceMatrix.needsUpdate = true;

    ([["a", JA], ["b", JB]] as const).forEach(([id, J]) => {
      const w = J.localToWorld(tmp.a.set(0, -0.3, 0)).project(camera);
      place(id, ((w.x + 1) / 2) * size.width, ((1 - w.y) / 2) * size.height);
    });
  });

  const tones = [palette.solidA, palette.solidB];
  const clear = useMemo(() => [palette.solidA, palette.solidB].map((tone) => [THREE.BackSide, THREE.FrontSide].map((side) => jarGlass(tone, side))), []);
  useEffect(() => () => clear.flat().forEach((m) => m.dispose()), [clear]);
  return (
    <>
      {tones.map((tone, i) => (
        <group
          key={tone}
          ref={(el) => {
            jars.current[i] = el;
          }}
        >
          {/* Clear glass, drawn back faces first. */}
          {clear[i].map((m, j) => (
            <mesh key={m.side} geometry={g.jar} material={m} renderOrder={2 + j} />
          ))}
          <mesh
            geometry={g.lid}
            castShadow
            receiveShadow
            ref={(el) => {
              lids.current[i] = el;
            }}
          >
            <meshStandardMaterial color={tone} roughness={0.24} />
          </mesh>
        </group>
      ))}

      <group ref={lock}>
        {tones.map((tone, i) => (
          <mesh
            key={tone}
            geometry={g.body}
            castShadow
            receiveShadow
            ref={(el) => {
              halves.current[i] = el;
            }}
          >
            <meshStandardMaterial color={tone} roughness={0.24} />
          </mesh>
        ))}
        <mesh ref={keyhole} geometry={g.keyhole} position={[0, 0.02, 0.395]}>
          <meshStandardMaterial color={palette.night[1]} roughness={0.6} />
        </mesh>
        <mesh ref={shackle} geometry={g.shackle} castShadow receiveShadow>
          <meshStandardMaterial color={STEEL} metalness={0.85} roughness={0.22} />
        </mesh>
      </group>

      <group ref={scale}>
        <mesh geometry={g.foot} castShadow receiveShadow>
          <meshStandardMaterial color={palette.solidA} roughness={0.28} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 2.1, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.1, 3.3, 8, 20]} />
          <meshStandardMaterial color={palette.solidA} roughness={0.28} />
        </mesh>
        <group ref={beam} position={[0, 3.75, 0]}>
          <mesh geometry={g.bar} castShadow receiveShadow>
            <meshStandardMaterial color={palette.solidB} roughness={0.28} />
          </mesh>
          <mesh rotation-x={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.34, 32]} />
            <meshStandardMaterial color={STEEL} metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
        {[0, 1].map((i) => (
          <group
            key={i}
            ref={(el) => {
              pans.current[i] = el;
            }}
          >
            <mesh geometry={g.pan} castShadow receiveShadow>
              <meshStandardMaterial color={STEEL} metalness={0.7} roughness={0.26} side={THREE.DoubleSide} />
            </mesh>
            {[0, 1, 2].map((j) => {
              const a = (j / 3) * Math.PI * 2 + Math.PI / 6;
              const [x, z] = [Math.cos(a) * PAN_R, Math.sin(a) * PAN_R];
              const len = Math.hypot(PAN_R, HANG - 0.15);
              const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-x, HANG - 0.15, -z).normalize());
              return (
                <mesh key={j} position={[x / 2, (HANG + 0.15) / 2, z / 2]} quaternion={q}>
                  <cylinderGeometry args={[0.014, 0.014, len, 6]} />
                  <meshStandardMaterial color={palette.ink} roughness={0.4} />
                </mesh>
              );
            })}
          </group>
        ))}
      </group>

      <instancedMesh ref={balls} args={[undefined, undefined, orders.length]} frustumCulled={false} castShadow receiveShadow>
        <sphereGeometry args={[1, 32, 20]} />
        <meshStandardMaterial roughness={0.22} />
      </instancedMesh>
    </>
  );
}

export default function BatchScene({ active, ...props }: BatchProps & { active: boolean }) {
  return (
    <Studio active={active} dark={() => darkness(props.p.get())}>
      <Story {...props} />
    </Studio>
  );
}
