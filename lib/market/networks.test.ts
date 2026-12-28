import { describe, expect, it } from "vitest";
import { pickNetwork } from "./networks";

describe("networks", () => {
  it("opens on the address's network, then the saved one, then devnet", () => {
    expect(pickNetwork("mainnet", "devnet")).toBe("mainnet");
    expect(pickNetwork(null, "mainnet")).toBe("mainnet");
    expect(pickNetwork("nope", "also-nope")).toBe("devnet");
    expect(pickNetwork(null, null)).toBe("devnet");
  });
});
