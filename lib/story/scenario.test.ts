import { describe, expect, it } from "vitest";
import { clear } from "../clearing";
import { buildScenario, formatPrice } from "./scenario";
import { CHAPTERS, RANGES, chapterAt, local } from "./timeline";

describe("scenario", () => {
  const s = buildScenario();

  it("is deterministic", () => {
    expect(buildScenario()).toEqual(s);
  });

  it("splits the batch between two leaders, each seeing only its half", () => {
    expect(s.seenA + s.seenB).toBe(s.orders.length);
    expect(s.seenA).toBeGreaterThan(0);
    expect(s.seenB).toBeGreaterThan(0);
    for (const o of s.orders) expect(o.leader).toBe(o.slot < s.leaderSpan ? "A" : "B");
  });

  it("shows the price the clearing code computes", () => {
    const c = clear(s.orders);
    expect(c?.price).toBe(s.price);
    const buys = s.orders.filter((o) => o.side === "buy").reduce((a, o) => a + o.fill, 0n);
    const sells = s.orders.filter((o) => o.side === "sell").reduce((a, o) => a + o.fill, 0n);
    expect(buys).toBe(s.volume);
    expect(sells).toBe(s.volume);
    for (const o of s.orders) expect(o.matched).toBe(o.fill > 0n);
  });

  it("formats cents", () => {
    expect(formatPrice(14207n)).toBe("142.07");
    expect(formatPrice(14190n)).toBe("141.90");
  });
});

describe("timeline", () => {
  it("covers [0, 1] in order", () => {
    expect(RANGES[CHAPTERS[0].id].start).toBe(0);
    expect(RANGES[CHAPTERS[CHAPTERS.length - 1].id].end).toBeCloseTo(1);
    expect(chapterAt(0)).toBe("slot");
    expect(chapterAt(0.999)).toBe("broadcast");
    expect(local(0, "seal")).toBe(0);
    expect(local(1, "seal")).toBe(1);
  });
});
