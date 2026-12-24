// Uniform-price clearing for one pair: every matched order in a batch fills at
// one price. Pure; sizes and prices are bigint (base units / price ticks).

export type Side = "buy" | "sell";
export type Order = { side: Side; size: bigint; limit: bigint };
export type Clearing = { price: bigint; volume: bigint; fills: bigint[] };

/** Buy size willing to trade at `price` (limit at or above it). */
export function demandAt(orders: readonly Order[], price: bigint): bigint {
  let d = 0n;
  for (const o of orders) if (o.side === "buy" && o.limit >= price) d += o.size;
  return d;
}

/** Sell size willing to trade at `price` (limit at or below it). */
export function supplyAt(orders: readonly Order[], price: bigint): bigint {
  let s = 0n;
  for (const o of orders) if (o.side === "sell" && o.limit <= price) s += o.size;
  return s;
}

const min = (a: bigint, b: bigint) => (a < b ? a : b);
const abs = (a: bigint) => (a < 0n ? -a : a);

/**
 * The clearing price, or null when nothing crosses. Candidates are the order
 * limits. Rule: most matched volume; then smallest |demand − supply|; then
 * market pressure: with excess demand take the highest tied price, else the lowest.
 */
export function clearingPrice(orders: readonly Order[]): bigint | null {
  const prices = [...new Set(orders.map((o) => o.limit))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  let best: { p: bigint; vol: bigint; imb: bigint; excess: bigint } | null = null;
  const tied: bigint[] = [];
  for (const p of prices) {
    const d = demandAt(orders, p);
    const s = supplyAt(orders, p);
    const vol = min(d, s);
    if (vol === 0n) continue;
    const imb = abs(d - s);
    if (!best || vol > best.vol || (vol === best.vol && imb < best.imb)) {
      best = { p, vol, imb, excess: d - s };
      tied.length = 0;
      tied.push(p);
    } else if (vol === best.vol && imb === best.imb) {
      tied.push(p);
    }
  }
  if (!best) return null;
  return best.excess > 0n ? tied[tied.length - 1] : tied[0];
}

/**
 * Clears the batch. The short side fills in full; the long side shares the
 * volume pro rata (floor), and leftover units go one each in reveal order.
 * `fills[i]` is order i's filled size.
 */
export function clear(orders: readonly Order[]): Clearing | null {
  const price = clearingPrice(orders);
  if (price === null) return null;
  const isIn = (o: Order) => (o.side === "buy" ? o.limit >= price : o.limit <= price);
  const d = demandAt(orders, price);
  const s = supplyAt(orders, price);
  const volume = min(d, s);
  const longSide: Side = d > s ? "buy" : "sell";
  const longTotal = d > s ? d : s;
  const fills = orders.map((o) => {
    if (!isIn(o)) return 0n;
    if (o.side !== longSide || d === s) return o.size;
    return (o.size * volume) / longTotal;
  });
  if (d !== s) {
    let left = volume - fills.reduce((a, f, i) => (orders[i].side === longSide ? a + f : a), 0n);
    for (let i = 0; i < orders.length && left > 0n; i++) {
      const o = orders[i];
      if (o.side === longSide && isIn(o) && fills[i] < o.size) {
        fills[i] += 1n;
        left -= 1n;
      }
    }
  }
  return { price, volume, fills };
}
