import { describe, expect, it } from "vitest";
import { createReplay, type ReplaySource } from "./replay";
import type { SlotWindow } from "./window";

/** A fake chain: slot `s` is led by L<turn>, every 7th slot is skipped, 400 ms per slot. */
function fakeChain(head: bigint): ReplaySource & { head: bigint; calls: [bigint, number][] } {
  const chain = {
    head,
    calls: [] as [bigint, number][],
    async latestSlot() {
      return chain.head;
    },
    async fetchWindow(start: bigint, n: number): Promise<SlotWindow> {
      chain.calls.push([start, n]);
      const slots = Array.from({ length: n }, (_, i) => {
        const slot = start + BigInt(i);
        return { slot, leader: `L${slot / 4n}`, skipped: slot % 7n === 0n };
      });
      return { slots, startTime: Number(start) * 400, endTime: Number(start + BigInt(n - 1)) * 400 };
    },
  };
  return chain;
}

function manualTimers() {
  const pending: (() => void)[] = [];
  return {
    setTimer: (fn: () => void) => pending.push(fn),
    clearTimer: () => {},
    async step() {
      const fn = pending.shift();
      fn?.();
      await new Promise((r) => setTimeout(r, 0));
    },
  };
}

describe("recent replay", () => {
  it("plays the last window in order, one slot per tick", async () => {
    const chain = fakeChain(1000n);
    const t = manualTimers();
    const r = createReplay(chain, { windowSlots: 200, now: () => 1000 * 400 + 5000, ...t });
    await r.start();
    expect(chain.calls[0]).toEqual([801n, 200]);
    expect(r.getSnapshot().current?.slot).toBe(801n);
    await t.step();
    await t.step();
    const s = r.getSnapshot();
    expect(s.mode).toBe("replay");
    expect(s.current?.slot).toBe(803n);
    expect(s.recent.map((x) => x.slot)).toEqual([801n, 802n, 803n]);
    // Slot 803 was produced at 803*400 ms; "now" is 1000*400 + 5 s.
    expect(s.behindMs).toBe((1000 - 803) * 400 + 5000);
    r.stop();
  });

  it("fetches the next window from where it left off", async () => {
    const chain = fakeChain(1000n);
    const t = manualTimers();
    const r = createReplay(chain, { windowSlots: 200, ...t });
    await r.start();
    chain.head = 1100n;
    for (let i = 0; i < 60; i++) await t.step();
    expect(chain.calls[1]).toEqual([1001n, 100]);
    r.stop();
  });

  it("reports errors and recovers", async () => {
    let fail = true;
    const chain = fakeChain(1000n);
    const flaky: ReplaySource = {
      latestSlot: () => (fail ? Promise.reject(new Error("rate limited")) : chain.latestSlot()),
      fetchWindow: (s, n) => chain.fetchWindow(s, n),
    };
    const t = manualTimers();
    const r = createReplay(flaky, t);
    await r.start();
    expect(r.getSnapshot()).toMatchObject({ mode: "error", error: "rate limited" });
    fail = false;
    await t.step();
    await t.step();
    expect(r.getSnapshot().mode).toBe("replay");
    r.stop();
  });

  it("plays slots at the pace of their block times", async () => {
    const chain = fakeChain(1000n);
    const waits: number[] = [];
    const pending: (() => void)[] = [];
    const r = createReplay(chain, {
      windowSlots: 200,
      slotMs: 250,
      setTimer: (fn, ms) => {
        waits.push(ms);
        pending.push(fn);
      },
      clearTimer: () => {},
    });
    await r.start();
    // The fake chain makes a slot every 400 ms.
    expect(waits[0]).toBe(400);
    r.stop();
  });
});
