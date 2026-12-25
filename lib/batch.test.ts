import { describe, expect, it } from "vitest";
import {
  DEFAULT_SCHEDULE as S,
  batchById,
  batchesAt,
  checkSchedule,
  commitSlots,
  phaseAt,
  settleOutcome,
  targetBatch,
  turnOf,
  turnsAmong,
  type Schedule,
} from "./batch";

const k = (perLeader: number): Schedule => ({ leaderSpan: 4, perLeader, revealLen: perLeader });

describe("batch geometry", () => {
  it("2-2-2: commit on A's last two and B's first two, then two of reveal", () => {
    // Turns: A = 0..3, B = 4..7. Batch 1 straddles the handover at slot 4.
    const b = batchById(S, 1n);
    expect(commitSlots(b)).toEqual([2n, 3n, 4n, 5n]);
    expect(b.revealEnd).toBe(8n);
    expect(turnsAmong(S, commitSlots(b))).toBe(2);
  });

  it("every k from 1 to leaderSpan gives k slots from each of two leaders", () => {
    for (const n of [1, 2, 3, 4]) {
      const s = k(n);
      const slots = commitSlots(batchById(s, 10n));
      expect(slots.length).toBe(2 * n);
      expect(slots.filter((x) => turnOf(s, x) === 9n).length).toBe(n);
      expect(slots.filter((x) => turnOf(s, x) === 10n).length).toBe(n);
    }
  });

  it("rejects k outside 1..leaderSpan", () => {
    expect(() => checkSchedule(k(0))).toThrow();
    expect(() => checkSchedule(k(5))).toThrow();
    expect(() => checkSchedule(S)).not.toThrow();
  });

  it("finds the open batch, none mid-turn at k=1, two at k=4", () => {
    expect(batchesAt(S, 5n).map((b) => b.id)).toEqual([1n]);
    expect(batchesAt(k(1), 5n)).toEqual([]);
    expect(targetBatch(k(1), 5n).id).toBe(2n);
    expect(batchesAt(k(4), 5n).map((b) => b.id)).toEqual([1n, 2n]);
    expect(targetBatch(k(4), 5n).id).toBe(1n);
  });

  it("walks the phases", () => {
    const b = batchById(S, 1n); // commit 2..5, reveal 6..7
    expect(phaseAt(b, 1n)).toBe("upcoming");
    expect(phaseAt(b, 2n)).toBe("commit");
    expect(phaseAt(b, 5n)).toBe("commit");
    expect(phaseAt(b, 6n)).toBe("reveal");
    expect(phaseAt(b, 7n)).toBe("reveal");
    expect(phaseAt(b, 8n)).toBe("settled");
  });
});

describe("fork rule", () => {
  const b = batchById(S, 1n); // commit 2,3 (A) + 4,5 (B)
  const without = (...gone: bigint[]) => (x: bigint) => !gone.includes(x);

  it("settles when every slot is produced", () => {
    expect(settleOutcome(S, b, () => true)).toMatchObject({ turns: 2, result: "settles" });
  });

  it("settles when A's last slot is late and B builds around it", () => {
    const o = settleOutcome(S, b, without(3n));
    expect(o.surviving).toEqual([2n, 4n, 5n]);
    expect(o.result).toBe("settles");
  });

  it("rolls when both of A's slots are dropped: B alone would decide the batch", () => {
    const o = settleOutcome(S, b, without(2n, 3n));
    expect(o).toMatchObject({ turns: 1, result: "rolls" });
  });

  it("rolls when nothing survives", () => {
    expect(settleOutcome(S, b, () => false).result).toBe("rolls");
  });
});
