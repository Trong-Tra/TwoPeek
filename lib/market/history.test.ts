import { describe, expect, it } from "vitest";
import { flatSince, parseHistory, withHistory } from "./history";

const HOUR = 3_600_000;

describe("pool history", () => {
  it("turns GeckoTerminal rows into 10^-4 dollars and lots, oldest first", () => {
    const c = parseHistory({
      data: {
        attributes: {
          ohlcv_list: [
            [7200, 58.74, 58.88, 58.73, 58.755, 1175.1],
            [3600, 58.0, 59.0, 57.5, 58.74, 587.4],
            [0, null as unknown as number, 1, 1, 1, 1],
          ],
        },
      },
    });
    expect(c.map((x) => x.start)).toEqual([HOUR, 2 * HOUR]);
    expect(c[1]).toEqual({ start: 2 * HOUR, open: 587400n, high: 588800n, low: 587300n, close: 587550n, volume: 2000n });
    // $587.40 at 58.74 is 10 SOL: 1000 lots.
    expect(c[0].volume).toBe(1000n);
  });

  it("keeps an empty answer empty", () => {
    expect(parseHistory({})).toEqual([]);
  });

  it("puts the page's own newer hours after the history", () => {
    const h = (start: number) => ({ start, open: 1n, high: 1n, low: 1n, close: 1n, volume: 0n });
    expect(withHistory([h(0), h(HOUR)], [h(HOUR), h(2 * HOUR)]).map((x) => x.start)).toEqual([0, HOUR, 2 * HOUR]);
  });

  it("draws an untouched pool flat, hour by hour, since its last transaction", () => {
    const c = flatSince(1.5 * HOUR, 4.2 * HOUR, 6003n);
    expect(c.map((x) => x.start)).toEqual([HOUR, 2 * HOUR, 3 * HOUR, 4 * HOUR]);
    expect(c.every((x) => x.open === 6003n && x.low === 6003n && x.volume === 0n)).toBe(true);
  });
});
