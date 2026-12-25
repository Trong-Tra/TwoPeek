import { describe, expect, it } from "vitest";
import { DEFAULT_SCHEDULE as S } from "../batch";
import { addSlot, emptyStats } from "./stats";

const feed = (from: number, to: number, skipped: number[] = []) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ slot: BigInt(from + i), leader: `L${Math.floor((from + i) / 4)}`, skipped: skipped.includes(from + i) }));

const run = (slots: ReturnType<typeof feed>) => slots.reduce((st, s) => addSlot(st, s, S), emptyStats()).stats;

describe("feed stats", () => {
  it("counts slots, skips and leaders", () => {
    expect(run(feed(0, 11, [5]))).toMatchObject({ slots: 12, skipped: 1, leaders: 3 });
  });

  it("judges each batch whose commit window was fully seen", () => {
    // 2-2-2 commit windows: 2..5, 6..9. Window 10..13 is not finished at slot 11.
    expect(run(feed(2, 11))).toMatchObject({ settled: 2, rolled: 0 });
  });

  it("a batch whose first leader's two slots were skipped would roll", () => {
    expect(run(feed(2, 11, [2, 3]))).toMatchObject({ settled: 1, rolled: 1 });
  });

  it("does not judge a batch it only partly saw", () => {
    expect(run(feed(3, 5))).toMatchObject({ settled: 0, rolled: 0 });
  });
});
