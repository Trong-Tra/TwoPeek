import { describe, expect, it } from "vitest";
import { SOL_USD_ID, decodePriceUpdate, toCents } from "./pyth";

// A real devnet SOL/USD account, fetched with getAccountInfo.
const SAMPLE =
  "IvEjY51+9M1gMUcENA3t3zcf1CRyFI8kjp0abRpesqw6zYt/1dayQwHvDYtv2izrpB2hXUCV0do5Kg0vjtDGx7wPTPrIwoC1bdIG/m8BAAAAVlYaAAAAAAD4////7GouawAAAADrai5rAAAAAO7W2nIBAAAASVoTAAAAAACZSwEgAAAAAAA=";
const bytes = Uint8Array.from(atob(SAMPLE), (c) => c.charCodeAt(0));

describe("pyth price update", () => {
  it("decodes the SOL/USD feed", () => {
    const p = decodePriceUpdate(bytes);
    expect(p.feedId).toBe(SOL_USD_ID);
    expect(p.exponent).toBe(-8);
    expect(p.price).toBe(6173886162n);
    expect(p.publishTime).toBe(1798204140);
    expect(p.postedSlot).toBe(536955801n);
  });

  it("converts to cents", () => {
    expect(toCents(decodePriceUpdate(bytes))).toBe(6174n);
  });

  it("rejects short data", () => {
    expect(() => decodePriceUpdate(new Uint8Array(20))).toThrow();
  });
});
