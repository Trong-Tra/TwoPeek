import { describe, expect, it } from "vitest";
import { packRound } from "./pack";

describe("packRound", () => {
  it("piles orders inside a round container without overlap", () => {
    const radii = Array.from({ length: 25 }, (_, i) => 0.15 + (i % 5) * 0.015);
    const p = packRound(radii, 0.85);
    expect(packRound(radii, 0.85)).toEqual(p);
    p.forEach((a, i) => {
      expect(Math.hypot(a.x, a.z)).toBeLessThan(0.85 - radii[i] + 0.03);
      expect(a.y).toBeGreaterThan(radii[i]);
      for (let j = i + 1; j < p.length; j++)
        expect(Math.hypot(a.x - p[j].x, a.y - p[j].y, a.z - p[j].z)).toBeGreaterThan(radii[i] + radii[j] - 0.03);
    });
  });
});
