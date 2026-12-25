import { describe, expect, it } from "vitest";
import { formatUnits, parseUnits } from "./units";

describe("units", () => {
  it("parses decimals into base units", () => {
    expect(parseUnits("1.5", 2)).toBe(150n);
    expect(parseUnits("0.01", 2)).toBe(1n);
    expect(parseUnits("12", 2)).toBe(1200n);
    expect(parseUnits(".5", 2)).toBe(50n);
  });
  it("rejects junk and too much precision", () => {
    expect(parseUnits("", 2)).toBeNull();
    expect(parseUnits("1.234", 2)).toBeNull();
    expect(parseUnits("-1", 2)).toBeNull();
    expect(parseUnits("1e3", 2)).toBeNull();
  });
  it("formats base units", () => {
    expect(formatUnits(150n, 2)).toBe("1.50");
    expect(formatUnits(1234567n, 2)).toBe("12,345.67");
    expect(formatUnits(9264n * 150n, 4, 2)).toBe("138.96");
  });
});
