import { describe, expect, it } from "vitest";
import { chase, glide, pace } from "./pace";

const stops = [0, 700, 1400, 2100];
const go = (y: number, d: number) => pace(y, d, stops, 700);

describe("pace", () => {
  it("is slow in place and quick between sections", () => {
    expect(go(700, 20) - 700).toBeLessThan(13);
    expect(go(1050, 20) - 1050).toBeGreaterThan(27);
  });
  it("covers a section with a section's worth of input, whole or in steps", () => {
    expect(go(0, 700)).toBeCloseTo(700, 1);
    let y = 0;
    for (let i = 0; i < 20; i++) y = go(y, 35);
    expect(y).toBeCloseTo(700, 0);
  });
  it("never stops responding or reverses", () => {
    for (let y = 0; y < 2100; y += 13) expect(go(y, 5)).toBeGreaterThan(y);
  });
  it("retraces its way back", () => expect(go(go(300, 900), -900)).toBeCloseTo(300, 0));
  it("stays on the page", () => {
    expect(go(2000, 900)).toBe(2100);
    expect(go(100, -900)).toBe(0);
  });
});

describe("chase", () => {
  it("answers a wheel notch at once, and lands on it", () => {
    const notch = go(700, 160) - 700;
    expect(chase(0, notch, 1 / 60)).toBeGreaterThan(15);
    expect(chase(0, notch, 0.4)).toBeGreaterThan(notch * 0.99);
    expect(chase(0, notch, 0.4)).toBeLessThan(notch);
  });
});

describe("glide", () => {
  it("reaches the goal without passing it, at any frame rate", () => {
    for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
      let s = { x: 0, v: 0 };
      for (let t = 0; t < 2; t += dt) {
        s = glide(s.x, s.v, 700, dt);
        expect(s.x).toBeLessThanOrEqual(700);
      }
      expect(s.x).toBeGreaterThan(699.5);
    }
  });
});
