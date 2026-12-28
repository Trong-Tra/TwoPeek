// The wall behind the scene, which only shows shadows. A plain plane would run
// its shader on every pixel of the window, mostly to find no shadow there. This
// one is made of tiles that look the shadow up first and fold away without one.
import * as THREE from "three";

/** Tiles across and down, and the size of one in the scene. The shadow map covers less than this. */
const [ACROSS, DOWN, TILE] = [40, 32, 0.5];

export function wallGeometry() {
  const spots: number[] = [];
  const middles: number[] = [];
  const index: number[] = [];
  for (let j = 0; j < DOWN; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const [x, y] = [(i - ACROSS / 2) * TILE, (j - DOWN / 2) * TILE];
      const n = spots.length / 3;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        spots.push(x + a * TILE, y + b * TILE, 0);
        middles.push(x + TILE / 2, y + TILE / 2);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(spots.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute("middle", new THREE.Float32BufferAttribute(middles, 2));
  g.setIndex(index);
  return g;
}

/** 5 x 5 looks per tile, a little past its edges: closer together than the smallest shadow is wide. */
export function wallMaterial(color: string) {
  const m = new THREE.ShadowMaterial({ color, transparent: true, opacity: 0.1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        "void main() {",
        `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
        #endif
        attribute vec2 middle;
        void main() {`,
      )
      .replace(
        "#include <fog_vertex>",
        `#include <fog_vertex>
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          float shaded = 0.0;
          for ( int i = -2; i <= 2; i ++ ) for ( int j = -2; j <= 2; j ++ ) {
            vec4 at = directionalShadowMatrix[ 0 ] * modelMatrix * vec4( middle + vec2( i, j ) * ${(TILE * 0.27).toFixed(3)}, 0.0, 1.0 );
            at.xyz /= at.w;
            shaded += step( textureLod( directionalShadowMap[ 0 ], at.xy, 0.0 ).r, at.z - 0.0004 );
          }
          if ( shaded == 0.0 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
        #endif`,
      );
  };
  return m;
}
