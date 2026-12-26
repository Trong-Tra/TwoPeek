// Puts a bot's sandwich (one buy, one sell, same size) inside a batch and
// clears it again with the real clearing code. Demand and supply both grow by
// the same amount, so the price stays put and both legs fill at it.
import { clear, type Order } from "../clearing";

export type Cleared = { price: bigint; volume: bigint };

export function sandwich(orders: readonly Order[], size: bigint): { before: Cleared; after: Cleared; orders: Order[] } {
  const limits = orders.map((o) => o.limit);
  const hi = limits.reduce((a, b) => (b > a ? b : a));
  const lo = limits.reduce((a, b) => (b < a ? b : a));
  // Priced to fill whatever happens: buy at the top, sell at the bottom.
  const withBot: Order[] = [...orders, { side: "buy", size, limit: hi }, { side: "sell", size, limit: lo }];
  const before = clear(orders);
  const after = clear(withBot);
  if (!before || !after) throw new Error("batch does not cross");
  return { before: { price: before.price, volume: before.volume }, after: { price: after.price, volume: after.volume }, orders: withBot };
}
