import { describe, expect, it } from "vitest";
import { batchById, commitSlots, settleOutcome, turnOf, turnsAmong, type Schedule } from "./batch";
import { detectLeaderSpan } from "./leaderSpan";

const turns = (span: number, names: string[]) => names.flatMap((n) => Array<string>(span).fill(n));

describe("detectLeaderSpan", () => {
  it("reads 4 from a 4-slot schedule", () => {
    expect(detectLeaderSpan(100n, turns(4, ["A", "B", "C", "D"]))).toBe(4);
  });
  it("reads 2 from a 2-slot schedule", () => {
    expect(detectLeaderSpan(100n, turns(2, ["A", "B", "C", "D", "E", "F"]))).toBe(2);
  });
  it("handles a window that starts mid-turn", () => {
    expect(detectLeaderSpan(102n, ["A", "A", ...turns(4, ["B", "C", "D"])])).toBe(4);
  });
  it("is not fooled by one leader holding two turns in a row", () => {
    expect(detectLeaderSpan(0n, turns(2, ["A", "A", "B", "C", "C", "D"]))).toBe(2);
  });
  it("says null when the window is too short", () => {
    expect(detectLeaderSpan(0n, ["A", "A"])).toBeNull();
  });
});

describe("batches with 2-slot leaders (SIMD-0497)", () => {
  const two = (k: number): Schedule => ({ leaderSpan: 2, perLeader: k, revealLen: k });

  it("k = 1 and k = 2 still take k slots from each of two leaders", () => {
    for (const k of [1, 2]) {
      const s = two(k);
      const slots = commitSlots(batchById(s, 10n));
      expect(slots.length).toBe(2 * k);
      expect(turnsAmong(s, slots)).toBe(2);
      expect(slots.filter((x) => turnOf(s, x) === 9n).length).toBe(k);
    }
  });

  it("2-2-2 on 2-slot leaders: A's whole turn, then B's whole turn", () => {
    const b = batchById(two(2), 1n); // handover at slot 2
    expect(commitSlots(b)).toEqual([0n, 1n, 2n, 3n]);
    expect(b.revealEnd).toBe(6n);
  });

  it("the fork rule still rolls a batch only one leader survives in", () => {
    const s = two(2);
    const b = batchById(s, 1n);
    expect(settleOutcome(s, b, () => true).result).toBe("settles");
    expect(settleOutcome(s, b, (x) => x >= 2n).result).toBe("rolls");
    expect(settleOutcome(s, b, (x) => x === 1n || x === 2n).result).toBe("settles");
  });
});
