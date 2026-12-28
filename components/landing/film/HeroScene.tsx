// Hero object: the logo as the thing it stands for. A white door in two leaves
// with a keyhole cut through both; behind it a room, blue on the first leader's
// side, aqua on the second's, with a wall between them. Each side holds half of
// the orders, and they come together only when both leaves open.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { palette } from "@/lib/palette";
import { rng } from "@/lib/rng";
import { VIEW_H, type Follow, type SceneProps } from "./Studio";
import { keys, lerp, ramp } from "./timeline";

const COUNT = 45;
/** Half the door's width, half its height, the room's depth, a leaf's thickness. */
const [W, H, D, LEAF] = [1.62, 2.12, 1.5, 0.2];
const ROUND = 0.3;
/** Each leader's side of the door. */
const SIDES = [
  { s: -1, tone: palette.solidA, deep: palette.insideA },
  { s: 1, tone: palette.solidB, deep: palette.insideB },
];
/** One round of the hero: shut with a view through the keyhole, open, shut again. Seconds. */
const LOOP = 11;
const OPENING = [
  [0, 1],
  [0.9, 1],
  [2.5, 0],
  [7.4, 0],
  [9, 1],
  [LOOP, 1],
] as const;

/** The right half of the keyhole, from the logo: a round top on a widening foot. */
const HOLE = { r: 0.8, y: 0.44, neck: 0.33, neckY: -0.29, foot: 0.655, footY: -1.27 };

function leafGeometry() {
  const s = new THREE.Shape();
  const [w, h] = [W - 0.03, H - 0.03];
  s.moveTo(0, -h);
  s.lineTo(w - ROUND, -h);
  s.absarc(w - ROUND, -h + ROUND, ROUND, -Math.PI / 2, 0, false);
  s.lineTo(w, h - ROUND);
  s.absarc(w - ROUND, h - ROUND, ROUND, 0, Math.PI / 2, false);
  s.lineTo(0, h);
  s.lineTo(0, HOLE.y + HOLE.r);
  s.absarc(0, HOLE.y, HOLE.r, Math.PI / 2, Math.atan2(HOLE.neckY - HOLE.y, HOLE.neck), true);
  s.lineTo(HOLE.foot, HOLE.footY);
  s.lineTo(0, HOLE.footY);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: LEAF - 0.06, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 4, curveSegments: 40 });
  // Cut faces, around the keyhole and down the split, take the leader's colour.
  const at = g.getAttribute("position");
  const cut = new Float32Array(at.count);
  for (const { start, count, materialIndex } of g.groups) {
    if (!materialIndex) continue;
    for (let i = start; i < start + count; i += 3) {
      const inside = [0, 1, 2].every((j) => at.getX(i + j) < 0.86 && Math.abs(at.getY(i + j)) < 1.32) || [0, 1, 2].every((j) => at.getX(i + j) < 0.05);
      if (inside) cut.fill(1, i, i + 3);
    }
  }
  g.setAttribute("cut", new THREE.BufferAttribute(cut, 1));
  // Hung on its outer edge.
  g.translate(-W, 0, 0);
  return g;
}

/** A rounded rectangle, `inset` smaller than the doorway. */
function outline<T extends THREE.Path>(s: T, inset: number): T {
  const [w, h, r] = [W - inset, H - inset, Math.max(0.05, ROUND - inset)];
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w, h - r);
  s.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w + r, h);
  s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w, -h + r);
  s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** The white case around the room, open to the front. */
function caseGeometry() {
  const s = outline(new THREE.Shape(), -0.1);
  s.holes.push(outline(new THREE.Path(), 0));
  const g = new THREE.ExtrudeGeometry(s, { depth: D + LEAF, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 4, curveSegments: 16 });
  g.translate(0, 0, -D);
  return g;
}

/** The lip the leaves shut against: it hides the room behind the gap around them. */
function stopGeometry() {
  const s = outline(new THREE.Shape(), -0.02);
  s.holes.push(outline(new THREE.Path(), 0.13));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 16 });
  g.translate(0, 0, -0.115);
  return g;
}

/** The right half of the room, in one piece: a rounded back in the leader's colour, a deeper floor, ceiling and side. */
function roomGeometry(tone: string, deep: string) {
  const s = new THREE.Shape();
  s.moveTo(0, -H);
  s.lineTo(W - ROUND, -H);
  s.absarc(W - ROUND, -H + ROUND, ROUND, -Math.PI / 2, 0, false);
  s.lineTo(W, H - ROUND);
  s.absarc(W - ROUND, H - ROUND, ROUND, 0, Math.PI / 2, false);
  s.lineTo(0, H);
  const z = -(D + 0.1) / 2;
  const parts = [
    new THREE.ShapeGeometry(s, 16).translate(0, 0, -D + 0.02),
    new THREE.PlaneGeometry(D - 0.1, H * 2 - 0.32).rotateY(-Math.PI / 2).translate(W - 0.005, 0, z),
    ...[-1, 1].map((v) => new THREE.PlaneGeometry(W - 0.16, D - 0.1).rotateX((v * Math.PI) / 2).translate((W - 0.16) / 2, v * (H - 0.005), z)),
  ];
  const g = mergeGeometries(parts);
  const back = parts[0].getAttribute("position").count;
  const c = [new THREE.Color(tone), new THREE.Color(deep)];
  const paint = new Float32Array(g.getAttribute("position").count * 3);
  for (let i = 0; i < paint.length / 3; i++) c[i < back ? 0 : 1].toArray(paint, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(paint, 3));
  parts.forEach((p) => p.dispose());
  return g;
}

/** Lit from within a little, so the room's colours stay clear behind the door. */
function roomMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * 0.16;");
  };
  return m;
}

function leafMaterial(color: string) {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.34 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCut = { value: new THREE.Color(color) };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float cut;\nvarying float vCut;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCut = cut;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uCut;\nvarying float vCut;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uCut, vCut);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uCut * vCut * 0.25;");
  };
  return m;
}

function buildCloud() {
  const r = rng(11);
  return Array.from({ length: COUNT }, (_, i) => {
    const a = r() * Math.PI * 2;
    const d = 2 + r() * 1.9;
    const size = 0.11 + Math.pow(r(), 2) * 0.13;
    const side = i % 2 ? 1 : -1;
    return {
      r: size,
      push: new THREE.Vector3(),
      // Its place in the room, on one leader's side.
      home: new THREE.Vector3(side * (0.3 + r() * 1.05), -1.75 + r() * 3.5, -D + 0.28 + r() * 0.85),
      out: new THREE.Vector3(Math.cos(a) * d, -2 + r() * 4.1, 0.9 + Math.sin(a) * d * 0.5),
    };
  });
}

/** For the closing: how far the door has shut, and how far you are through it, both 0..1. */
type Closing = { shut: Follow; through: Follow };

/** `pointer` is where the mouse is in the window, each way from -1 to 1. */
export function Door({ p, still, closing, pointer }: SceneProps & { closing?: Closing; pointer: { x: number; y: number } }) {
  const { size } = useThree();
  const root = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const wall = useRef<THREE.Group>(null);
  const orders = useRef<THREE.InstancedMesh>(null);
  const tilt = useRef({ x: 0, y: 0 });

  const geo = useMemo(() => ({ leaf: leafGeometry(), box: caseGeometry(), stop: stopGeometry(), rooms: SIDES.map((c) => roomGeometry(c.tone, c.deep))}), []);
  const mats = useMemo(() => ({ leaves: SIDES.map((c) => leafMaterial(c.tone)), room: roomMaterial() }), []);
  const cloud = useMemo(() => buildCloud(), []);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), o: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion(), hand: new THREE.Vector3(), d: new THREE.Vector3() }), []);

  useEffect(
    () => () => {
      Object.values(geo).flat().forEach((g) => g.dispose());
      [...mats.leaves, mats.room].forEach((m) => m.dispose());
    },
    [geo, mats],
  );
  useFrame((state, dt) => {
    const [G, L, R, P, O] = [root.current, left.current, right.current, wall.current, orders.current];
    if (!G || !L || !R || !P || !O) return;
    const x = p.get();
    const t = still ? 0 : state.clock.elapsedTime;
    const viewW = (VIEW_H * size.width) / size.height;
    const wide = viewW > 8.5;
    const through = closing?.through.get() ?? 0;
    const enter = still || closing ? 1 : 1 - Math.pow(1 - Math.min(1, t / 1.5), 3);
    const beat = still ? 0 : keys(t % LOOP, OPENING);
    const open = closing ? Math.max(1 - ramp(still ? 1 : closing.shut.get(), 0, 0.85), ramp(through, 0.1, 0.75)) : Math.max(beat, ramp(x, 0.05, 0.6));
    // Orders stay put when you pass through; they only fly while the door plays.
    const out = closing ? 1 - ramp(still ? 1 : closing.shut.get(), 0, 0.7) : ramp(open, 0.3, 1);

    const k = 1 - Math.exp(-dt * 4);
    tilt.current.x += (pointer.y * 0.14 - tilt.current.x) * k;
    tilt.current.y += (pointer.x * 0.34 - tilt.current.y) * k;
    const home = closing
      ? { x: 0, y: wide ? -0.68 : 0.3, s: (wide ? 0.9 : 0.86) * Math.min(1, viewW / 5) }
      : { x: wide ? viewW * 0.3 : 0, y: wide ? -1.36 : -1.75, s: (wide ? 1.1 : 0.92) * Math.min(1, viewW / 5) };
    // Going through: the keyhole comes to the middle of the window and past it.
    const near = through * through;
    G.position.set(home.x, lerp(lerp(home.y - 6 * (1 - enter), home.y, enter), -0.1, ramp(through, 0, 0.6)) + x * 1.4 + Math.sin(t * 0.7) * 0.04 * (1 - through), near * 11);
    G.scale.setScalar(home.s);
    const turn = closing ? 0 : -0.3 + Math.sin(t * 0.55) * 0.16;
    G.rotation.set((0.06 + tilt.current.x) * (1 - through), (turn + (1 - enter) * 1.6 + tilt.current.y) * (1 - through) + x * 0.5, 0);
    L.rotation.y = -open * 1.95;
    R.rotation.y = open * 1.95;
    // The wall between the two sides draws back as the door opens.
    P.scale.z = Math.max(1 - ramp(open, 0, 0.45), 1e-3);
    G.updateMatrixWorld(true);
    // The pointer just in front of the door, in its own space.
    const hand = G.worldToLocal(tmp.hand.set((pointer.x * viewW) / 2, (-pointer.y * VIEW_H) / 2, 1.2));

    cloud.forEach((q, i) => {
      const { o } = tmp;
      // Out they go one after another, and back the same way.
      const late = (i % 9) * 0.035;
      const f = ramp(out, late, 0.7 + late);
      const sway = still ? 0 : 0.07;
      o.copy(q.out);
      if (!wide) o.x *= 0.62;
      else if (!closing && o.x < 0) o.x *= 0.75;
      o.multiplyScalar(1 + x * 0.6);
      o.lerpVectors(q.home, o, f);
      // Straight ahead through the doorway first, then wide.
      o.x = lerp(q.home.x, o.x, f * f);
      o.y = lerp(q.home.y, o.y, f * f);
      o.x += Math.sin(t * 0.6 + i * 1.7) * sway * (1 + f);
      o.y += Math.sin(t * 0.8 + i) * sway * (1 + f);
      if (!still) {
        const d = tmp.d.subVectors(o, hand);
        d.z *= 0.4;
        const far = d.length();
        d.multiplyScalar(far < 1.5 ? ((1.5 - far) * 0.75 * f) / Math.max(far, 0.05) : 0);
        q.push.lerp(d, 1 - Math.exp(-dt * 7));
        o.add(q.push);
      }
      G.localToWorld(o);
      tmp.m.compose(o, tmp.q, tmp.s.setScalar(q.r * G.scale.x));
      O.setMatrixAt(i, tmp.m);
    });
    O.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <group ref={root}>
        <mesh geometry={geo.box} castShadow receiveShadow>
          <meshStandardMaterial color="#ffffff" roughness={0.34} />
        </mesh>
        <mesh geometry={geo.stop} receiveShadow>
          <meshStandardMaterial color="#ffffff" roughness={0.34} />
        </mesh>
        {SIDES.map(({ s }, i) => (
          <mesh key={s} geometry={geo.rooms[i]} material={mats.room} scale-x={s} castShadow />
        ))}
        <group ref={wall} position-z={-D}>
          {SIDES.map(({ s, deep }) => (
            <mesh key={deep} position={[s * 0.012, 0, (D - 0.02) / 2]} rotation-y={(s * Math.PI) / 2}>
              <planeGeometry args={[D - 0.02, H * 2]} />
              <meshStandardMaterial color={deep} emissive={deep} emissiveIntensity={0.16} roughness={0.7} />
            </mesh>
          ))}
        </group>
        <group ref={left} position-x={-W}>
          <mesh geometry={geo.leaf} material={mats.leaves[0]} scale={[-1, 1, 1]} castShadow receiveShadow />
        </group>
        <group ref={right} position-x={W}>
          <mesh geometry={geo.leaf} material={mats.leaves[1]} castShadow receiveShadow />
        </group>
      </group>
      <instancedMesh ref={orders} args={[undefined, undefined, COUNT]} frustumCulled={false} castShadow>
        <sphereGeometry args={[1, 32, 20]} />
        <meshStandardMaterial roughness={0.24} />
      </instancedMesh>
    </>
  );
}
