// Smooth edges for a fraction of the usual price. Multisampling took most of
// the graphics card's time on a laptop, so the scene is drawn plain and its
// edges are then softened along their own direction (the FXAA method).
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

const vertexShader = /* glsl */ `
out vec2 at;
void main() {
  at = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D shot;
uniform vec2 px;
uniform float page;
in vec2 at;

// How bright a point looks once it lies on the page behind the canvas.
float light(vec4 c) { return dot(c.rgb, vec3(0.299, 0.587, 0.114)) + (1.0 - c.a) * page; }
float see(vec2 p) { return light(textureLod(shot, p, 0.0)); }

void main() {
  vec4 c = textureLod(shot, at, 0.0);
  float m = light(c);
  float n = see(at + vec2(0.0, px.y)), s = see(at - vec2(0.0, px.y));
  float e = see(at + vec2(px.x, 0.0)), w = see(at - vec2(px.x, 0.0));
  float top = max(m, max(max(n, s), max(e, w)));
  float range = top - min(m, min(min(n, s), min(e, w)));
  if (range < max(0.03, top * 0.08)) { gl_FragColor = c; return; }

  float ne = see(at + px), sw = see(at - px);
  float nw = see(at + vec2(-px.x, px.y)), se = see(at + vec2(px.x, -px.y));
  float level = abs(nw + ne - 2.0 * n) + 2.0 * abs(w + e - 2.0 * m) + abs(sw + se - 2.0 * s);
  float upright = abs(nw + sw - 2.0 * w) + 2.0 * abs(n + s - 2.0 * m) + abs(ne + se - 2.0 * e);
  // The larger bend tells which way the edge runs: across the screen, or up it.
  bool across = upright >= level;
  float a = across ? s : w, b = across ? n : e;
  float stepAcross = across ? px.y : px.x;
  float ga = abs(a - m), gb = abs(b - m);
  if (ga >= gb) stepAcross = -stepAcross;
  float g = max(ga, gb) * 0.25;
  float mid = 0.5 * (m + (ga >= gb ? a : b));

  // Walk along the edge both ways to find where it ends.
  vec2 p = at + (across ? vec2(0.0, stepAcross * 0.5) : vec2(stepAcross * 0.5, 0.0));
  vec2 along = across ? vec2(px.x, 0.0) : vec2(0.0, px.y);
  float da = 0.0, db = 0.0, ea = 0.0, eb = 0.0;
  bool fa = false, fb = false;
  float reach = 1.0;
  for (int i = 0; i < 10; i++) {
    if (!fa) { da = reach; ea = see(p - along * da) - mid; fa = abs(ea) >= g; }
    if (!fb) { db = reach; eb = see(p + along * db) - mid; fb = abs(eb) >= g; }
    if (fa && fb) break;
    reach += i < 4 ? 1.0 : (i < 7 ? 2.0 : 4.0);
  }
  float near = min(da, db);
  bool under = m < mid;
  bool turns = ((da < db ? ea : eb) < 0.0) != under;
  float shift = turns ? 0.5 - near / (da + db) : 0.0;

  // Single bright or dark points are softened a little too.
  float around = (2.0 * (n + s + e + w) + ne + nw + se + sw) / 12.0;
  float k = smoothstep(0.0, 1.0, clamp(abs(around - m) / range, 0.0, 1.0));
  shift = max(shift, k * k * 0.6);
  gl_FragColor = textureLod(shot, at + (across ? vec2(0.0, shift * stepAcross) : vec2(shift * stepAcross, 0.0)), 0.0);
}`;

/** Draws the scene, then smooths its edges. `dark` tells how dark the page behind it is, 0..1. */
export function Smooth({ dark }: { dark?: () => number }) {
  const { gl, size, viewport } = useThree();
  const [width, height] = [Math.floor(size.width * viewport.dpr), Math.floor(size.height * viewport.dpr)];
  const pass = useMemo(() => {
    const shot = new THREE.FramebufferTexture(width, height);
    shot.minFilter = shot.magFilter = THREE.LinearFilter;
    const material = new THREE.ShaderMaterial({
      uniforms: { shot: { value: shot }, px: { value: new THREE.Vector2(1 / width, 1 / height) }, page: { value: 1 } },
      vertexShader,
      fragmentShader,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    sheet.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(sheet);
    const camera = new THREE.Camera();
    return {
      draw: (page: number) => {
        gl.copyFramebufferToTexture(shot);
        material.uniforms.page.value = page;
        gl.render(scene, camera);
      },
      dispose: () => {
        shot.dispose();
        material.dispose();
        sheet.geometry.dispose();
      },
    };
  }, [gl, width, height]);
  useEffect(() => pass.dispose, [pass]);
  // A priority above zero hands the drawing over to this component.
  useFrame(({ scene, camera }) => {
    gl.render(scene, camera);
    pass.draw(0.94 - 0.84 * (dark?.() ?? 0));
  }, 1);
  return null;
}
