// How many consecutive slots each leader gets, read from the real schedule.
// Solana uses 4 today; SIMD-0497 proposed 2. TwoPeek takes the span as a
// value, so this tells the feed which one the chain is actually running.

/**
 * The leader span seen in a run of consecutive slots' leaders, or null if the
 * window is too short to tell. Turns start at multiples of the span, so the
 * span is the largest of 4, 2, 1 where every aligned block of that many slots
 * has a single leader.
 */
export function detectLeaderSpan(start: bigint, leaders: readonly string[], candidates: readonly number[] = [4, 2, 1]): number | null {
  for (const span of [...candidates].sort((a, b) => b - a)) {
    const n = BigInt(span);
    let first = Number((n - (start % n)) % n); // first index on a turn boundary
    let blocks = 0;
    let ok = true;
    for (; first + span <= leaders.length; first += span) {
      const who = leaders[first];
      for (let i = 1; i < span; i++) if (leaders[first + i] !== who) ok = false;
      if (!ok) break;
      blocks++;
    }
    // A span only counts if it is seen to change hands, not just repeat.
    if (ok && blocks >= 2 && new Set(leaders.slice(0, first)).size >= 2) return span;
  }
  return null;
}
