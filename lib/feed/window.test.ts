import { describe, expect, it } from "vitest";
import { buildWindow, shortAddress } from "./window";

describe("buildWindow", () => {
  it("marks slots with no block as skipped", () => {
    const w = buildWindow(100n, ["A", "A", "B", "B"], [100, 101, 103]);
    expect(w).toEqual([
      { slot: 100n, leader: "A", skipped: false },
      { slot: 101n, leader: "A", skipped: false },
      { slot: 102n, leader: "B", skipped: true },
      { slot: 103n, leader: "B", skipped: false },
    ]);
  });

  it("drops slots newer than the last produced block", () => {
    const w = buildWindow(100n, ["A", "A", "B", "B"], [100, 101]);
    expect(w.map((s) => s.slot)).toEqual([100n, 101n]);
  });

  it("shortens addresses", () => {
    expect(shortAddress("HSDTBsK77Ad1kPYAVbo6thcZqre5RzqoCFwQY7yEzDwF")).toBe("HSDT…zDwF");
  });
});
