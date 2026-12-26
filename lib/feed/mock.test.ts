import { describe, expect, it } from "vitest";
import { mockLeader, mockPrice, mockSkipped, mockSource } from "./mock";

describe("mock feed", () => {
  it("ticks one slot every 400 ms", async () => {
    let t = 1_800_000_000_000;
    const src = mockSource(() => t);
    const a = await src.latestSlot();
    t += 4000;
    expect((await src.latestSlot()) - a).toBe(10n);
  });

  it("keeps one leader for a whole turn and repeats itself exactly", async () => {
    const w = await mockSource().fetchWindow(4_000n, 8);
    expect(new Set(w.slots.slice(0, 4).map((s) => s.leader)).size).toBe(1);
    expect(w.slots[4].leader).toBe(mockLeader(4_007n));
    expect(await mockSource().fetchWindow(4_000n, 8)).toEqual(w);
  });

  it("skips a few slots, not many", () => {
    const n = Array.from({ length: 4000 }, (_, i) => mockSkipped(BigInt(i + 9_000))).filter(Boolean).length;
    expect(n / 4000).toBeGreaterThan(0.02);
    expect(n / 4000).toBeLessThan(0.1);
  });

  it("wanders around 142 USDC", () => {
    for (let i = 0; i < 500; i++) {
      const p = Number(mockPrice(i * 37 * 60_000));
      expect(Math.abs(p - 14_200)).toBeLessThan(1200);
    }
  });
});
