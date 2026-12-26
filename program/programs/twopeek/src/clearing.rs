//! Uniform-price clearing for one batch. A line-for-line port of
//! `lib/clearing.ts`; both are checked against `tests/vectors/clearing.json`,
//! so the app can never disagree with the chain.
//!
//! Sizes are lots, prices are quote atoms per lot, both whole numbers.

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Side {
    Buy,
    Sell,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Order {
    pub side: Side,
    pub size: u64,
    pub limit: u64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Clearing {
    pub price: u64,
    pub volume: u64,
    /// `fills[i]` is order i's filled size, in reveal order.
    pub fills: Vec<u64>,
}

/// Buy size willing to trade at `price` (limit at or above it).
pub fn demand_at(orders: &[Order], price: u64) -> u128 {
    orders.iter().filter(|o| o.side == Side::Buy && o.limit >= price).map(|o| o.size as u128).sum()
}

/// Sell size willing to trade at `price` (limit at or below it).
pub fn supply_at(orders: &[Order], price: u64) -> u128 {
    orders.iter().filter(|o| o.side == Side::Sell && o.limit <= price).map(|o| o.size as u128).sum()
}

/// The clearing price, or `None` when nothing crosses. Candidates are the
/// order limits. Most matched volume; then smallest |demand - supply|; then
/// market pressure: with excess demand the highest tied price, else the lowest.
pub fn clearing_price(orders: &[Order]) -> Option<u64> {
    let mut prices: Vec<u64> = orders.iter().map(|o| o.limit).collect();
    prices.sort_unstable();
    prices.dedup();
    // (vol, imb, excess demand > 0, first tied, last tied)
    let mut best: Option<(u128, u128, bool, u64, u64)> = None;
    for p in prices {
        let d = demand_at(orders, p);
        let s = supply_at(orders, p);
        let vol = d.min(s);
        if vol == 0 {
            continue;
        }
        let imb = d.abs_diff(s);
        match best {
            Some((bv, bi, _, _, _)) if vol < bv || (vol == bv && imb > bi) => {}
            Some((bv, bi, ex, first, _)) if vol == bv && imb == bi => best = Some((bv, bi, ex, first, p)),
            _ => best = Some((vol, imb, d > s, p, p)),
        }
    }
    best.map(|(_, _, excess, first, last)| if excess { last } else { first })
}

/// Clears the batch. The short side fills in full; the long side shares the
/// volume pro rata (floor), and leftover lots go one each in reveal order.
pub fn clear(orders: &[Order]) -> Option<Clearing> {
    let price = clearing_price(orders)?;
    let is_in = |o: &Order| match o.side {
        Side::Buy => o.limit >= price,
        Side::Sell => o.limit <= price,
    };
    let d = demand_at(orders, price);
    let s = supply_at(orders, price);
    let volume = d.min(s);
    let long_side = if d > s { Side::Buy } else { Side::Sell };
    let long_total = d.max(s);
    let mut fills: Vec<u64> = orders
        .iter()
        .map(|o| {
            if !is_in(o) {
                0
            } else if o.side != long_side || d == s {
                o.size
            } else {
                // Never above o.size, so it fits in u64.
                ((o.size as u128 * volume) / long_total) as u64
            }
        })
        .collect();
    if d != s {
        let given: u128 = orders.iter().zip(&fills).filter(|(o, _)| o.side == long_side).map(|(_, f)| *f as u128).sum();
        let mut left = volume - given;
        for (o, f) in orders.iter().zip(fills.iter_mut()) {
            if left == 0 {
                break;
            }
            if o.side == long_side && is_in(o) && *f < o.size {
                *f += 1;
                left -= 1;
            }
        }
    }
    // volume <= sum of one side's sizes, each u64, and orders are capped per batch.
    Some(Clearing { price, volume: volume as u64, fills })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    #[derive(Deserialize)]
    struct VOrder {
        side: String,
        size: String,
        limit: String,
    }
    #[derive(Deserialize)]
    struct VResult {
        price: String,
        volume: String,
        fills: Vec<String>,
    }
    #[derive(Deserialize)]
    struct Vector {
        name: String,
        orders: Vec<VOrder>,
        result: Option<VResult>,
    }

    #[test]
    fn matches_the_shared_vectors() {
        let raw = include_str!("../../../../tests/vectors/clearing.json");
        let vectors: Vec<Vector> = serde_json::from_str(raw).unwrap();
        assert!(vectors.len() >= 20);
        for v in vectors {
            let orders: Vec<Order> = v
                .orders
                .iter()
                .map(|o| Order {
                    side: if o.side == "buy" { Side::Buy } else { Side::Sell },
                    size: o.size.parse().unwrap(),
                    limit: o.limit.parse().unwrap(),
                })
                .collect();
            let got = clear(&orders);
            match (&v.result, got) {
                (None, None) => {}
                (Some(want), Some(got)) => {
                    assert_eq!(got.price.to_string(), want.price, "{}: price", v.name);
                    assert_eq!(got.volume.to_string(), want.volume, "{}: volume", v.name);
                    let fills: Vec<String> = got.fills.iter().map(|f| f.to_string()).collect();
                    assert_eq!(fills, want.fills, "{}: fills", v.name);
                }
                (want, got) => panic!("{}: want {:?}, got {:?}", v.name, want.is_some(), got),
            }
        }
    }
}
