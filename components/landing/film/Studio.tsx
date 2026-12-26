"use client";

// The studio every 3D object is shot in: one canvas set-up, one light rig,
// one glossy material. Keeps itself smooth by lowering its own resolution.
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { palette } from "@/lib/palette";
import { lerp } from "./timeline";

/** World units visible top to bottom. */
export const VIEW_H = 7.5;

function Lights({ dark }: { dark?: () => number }) {
  const key = useRef<THREE.DirectionalLight>(null);
  const wall = useRef<THREE.ShadowMaterial>(null);
  useFrame((state) => {
    const d = dark?.() ?? 0;
    state.scene.environmentIntensity = lerp(0.85, 0.42, d);
    if (key.current) key.current.intensity = lerp(2.2, 1.3, d);
    if (wall.current) wall.current.opacity = 0.1 * (1 - d);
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
      <Environment resolution={256} frames={1}>
        <color attach="background" args={[palette.steel]} />
        <Lightformer intensity={3.2} position={[0, 6, 3]} rotation-x={Math.PI / 2} scale={[9, 6, 1]} />
        <Lightformer intensity={2.4} position={[-6, 1.5, 3]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer intensity={1.6} position={[6, 0, 2]} rotation-y={-Math.PI / 2} scale={[5, 1.2, 1]} />
        <Lightformer intensity={0.5} color={palette.ink} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
      </Environment>
      <mesh position={[0, 0, -3.4]} receiveShadow>
        <planeGeometry args={[60, 30]} />
        <shadowMaterial ref={wall} color={palette.ink} transparent opacity={0.1} />
      </mesh>
    </>
  );
}

/** What every scene gets from the page. */
export type SceneProps = { p: MotionValue<number>; still: boolean };

export function Studio({ active, dark, children }: { active: boolean; dark?: () => number; children: ReactNode }) {
  // Sharpness gives way before smoothness: drop resolution if frames run late.
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, 1.5));
  return (
    <Canvas
      shadows={{ type: THREE.VSMShadowMap }}
      // Off screen it draws once, so shaders are ready before you arrive.
      frameloop={active ? "always" : "demand"}
      dpr={dpr}
      // The usual film look greys strong colours; this one keeps them.
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping }}
      camera={{ fov: 30, near: 1, far: 40, position: [0, 0, 14] }}
    >
      {active && <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} />}
      <Lights dark={dark} />
      {children}
    </Canvas>
  );
}
