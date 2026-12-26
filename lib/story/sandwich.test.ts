import { expect, it } from "vitest";
import { sandwich } from "./sandwich";
import { buildScenario } from "./scenario";

it("a sandwich inside one batch doesn't move the clearing price", () => {
  const { orders } = buildScenario({ batchLen: 4, leaderSpan: 2 });
  for (const size of [1n, 5n, 20n, 200n]) {
    const s = sandwich(orders, size);
    expect(s.after.price).toBe(s.before.price);
    expect(s.after.volume).toBe(s.before.volume + size);
  }
});
