import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { vectors } from "./vectors";
import { batchVectors } from "./batchVectors";

describe("shared clearing vectors", () => {
  it("tests/vectors/clearing.json is what lib/clearing.ts computes (run npm run vectors)", () => {
    const file = JSON.parse(readFileSync("tests/vectors/clearing.json", "utf8"));
    expect(file).toEqual(vectors());
  });
});

describe("shared batch vectors", () => {
  it("tests/vectors/batch.json is what lib/batch.ts computes (run npm run vectors)", () => {
    const file = JSON.parse(readFileSync("tests/vectors/batch.json", "utf8"));
    expect(file).toEqual(batchVectors());
  });
});
