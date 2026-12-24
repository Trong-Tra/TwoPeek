import { describe, expect, it } from "vitest";
import {
  DEFAULT_SCHEDULE as S,
  batchAt,
  batchById,
  lastSlot,
  offsetInBatch,
  phaseAt,
  spansTwoTurns,
  turnOf,
  turnsSpanned,
  type Schedule,
} from "./batch";

describe("batch geometry", () => {
  it("maps a slot to its batch and offset", () => {
    expect(batchAt(S, 13n)).toEqual({ id: 1n, firstSlot: 8n, len: 8 });
    expect(offsetInBatch(S, 13n)).toBe(5);
    expect(lastSlot(batchById(S, 1n))).toBe(15n);
  });

  it("returns null before the first batch", () => {
    expect(batchAt({ ...S, offset: 100n }, 99n)).toBeNull();
    expect(batchAt({ ...S, offset: 100n }, 100n)?.id).toBe(0n);
  });

  it("finds leader turns", () => {
    expect(turnOf(S, 3n)).toBe(0n);
    expect(turnOf(S, 4n)).toBe(1n);
    expect(turnOf({ ...S, leaderSpan: 2 }, 5n)).toBe(2n);
  });

  it("an 8-slot batch aligned to turns spans exactly two 4-slot turns", () => {
    expect(turnsSpanned(S, batchById(S, 0n))).toBe(2);
    expect(spansTwoTurns(S, batchById(S, 0n))).toBe(true);
  });

  it("a batch inside one turn fails the two-turn check", () => {
    const one: Schedule = { leaderSpan: 4, batchLen: 4, offset: 0n };
    expect(spansTwoTurns(one, batchById(one, 3n))).toBe(false);
    const shifted: Schedule = { ...one, offset: 2n };
    expect(spansTwoTurns(shifted, batchById(shifted, 0n))).toBe(true);
  });

  it("walks the phases", () => {
    const b = batchById(S, 1n); // slots 8..15
    expect(phaseAt(b, 7n)).toBe("upcoming");
    expect(phaseAt(b, 8n)).toBe("commit");
    expect(phaseAt(b, 15n)).toBe("commit");
    expect(phaseAt(b, 16n)).toBe("reveal");
    expect(phaseAt(b, 23n)).toBe("reveal");
    expect(phaseAt(b, 24n)).toBe("settled");
  });
});
