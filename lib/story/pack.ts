// Rest positions for orders piled in a round container: spheres dropped in and
// pushed apart until they no longer overlap. Deterministic.
import { rng } from "../rng";

export type Held = { x: number; y: number; z: number };

/** Piles spheres of the given radii on y = 0.07 inside a cylinder of radius `room`. */
export function packRound(radii: readonly number[], room: number, seed = 7): Held[] {
  const r = rng(seed);
  const floor = 0.07;
  const p = radii.map((q, i) => {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * (room - q);
    return { x: Math.cos(a) * d, y: floor + q + i * 0.08, z: Math.sin(a) * d };
  });
  for (let it = 0; it < 500; it++) {
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      if (it < 380) a.y -= 0.008;
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
        const d = Math.hypot(dx, dy, dz) || 1e-6;
        const over = radii[i] + radii[j] - d;
        if (over <= 0) continue;
        const k = (over / d) * 0.5;
        a.x -= dx * k;
        a.y -= dy * k;
        a.z -= dz * k;
        b.x += dx * k;
        b.y += dy * k;
        b.z += dz * k;
      }
      const rho = Math.hypot(a.x, a.z);
      const max = room - radii[i];
      if (rho > max) {
        a.x *= max / rho;
        a.z *= max / rho;
      }
      a.y = Math.max(a.y, floor + radii[i]);
    }
  }
  return p;
}
