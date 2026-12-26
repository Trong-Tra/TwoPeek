// See-through glass without a second render: colour gathers where the surface
// turns away from you, and reflections stay solid.
import * as THREE from "three";

const CHUNK = "#include <opaque_fragment>";

/** Adds glass to a standard material's fragment shader: opacity facing you, and at the edges. */
export const glass = (fragment: string, clear: number, edge: number, falloff = 1.6, gloss = 0.3) =>
  fragment.replace(
    CHUNK,
    `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), ${falloff.toFixed(1)});
    float shine = smoothstep(0.55, 1.3, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) - 0.35);
    diffuseColor.a = clamp(mix(${clear.toFixed(3)}, ${edge.toFixed(3)}, rim) + shine * ${gloss.toFixed(2)}, 0.0, 1.0);
    ${CHUNK}`,
  );

/** One face of a clear jar: a light tint, stronger at the outline. */
export function jarGlass(color: string, side: THREE.Side) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.08, transparent: true, side, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = glass(s.fragmentShader, 0.02, 0.5, 3, 0.06);
  };
  return m;
}
