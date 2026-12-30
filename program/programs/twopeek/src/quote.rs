//! What Orca would charge or pay for a batch's leftover, worked out here from
//! the pool's own state: its liquidity, price and fee. Exact for a swap that
//! stays in one liquidity range, as every swap in a full-range pool does; in a
//! concentrated pool that crosses a tick it is a guess, and Orca's own check
//! (the swap's threshold) still keeps every order's tolerance. Every rounding
//! goes against the trader, so Orca never does worse than this says.

/// Orca's fee rate unit: hundredths of a basis point.
pub const FEE_ONE: u128 = 1_000_000;
const ONE_X64: u128 = 1 << 64;

/// A Whirlpool's state, as much as a swap's price needs.
#[derive(Clone, Copy, Debug)]
pub struct Pool {
    pub liquidity: u128,
    pub sqrt_price: u128,
    /// Hundredths of a basis point: 10_000 is 1%.
    pub fee_rate: u128,
}

impl Pool {
    /// From a Whirlpool's raw account data.
    pub fn read(d: &[u8]) -> Pool {
        Pool {
            fee_rate: u16::from_le_bytes([d[45], d[46]]) as u128,
            liquidity: u128::from_le_bytes(d[49..65].try_into().unwrap()),
            sqrt_price: u128::from_le_bytes(d[65..81].try_into().unwrap()),
        }
    }
}

/// a × b, as (high, low) 128-bit halves.
fn mul_wide(a: u128, b: u128) -> (u128, u128) {
    let (a1, a0) = (a >> 64, a & u64::MAX as u128);
    let (b1, b0) = (b >> 64, b & u64::MAX as u128);
    let (lo, mid1, mid2, hi) = (a0 * b0, a0 * b1, a1 * b0, a1 * b1);
    let (mid, c1) = mid1.overflowing_add(mid2);
    let (low, c2) = lo.overflowing_add(mid << 64);
    let high = hi + (mid >> 64) + ((c1 as u128) << 64) + c2 as u128;
    (high, low)
}

/// a × b ÷ c, rounded up or down; None if it doesn't fit 128 bits.
pub fn mul_div(a: u128, b: u128, c: u128, up: bool) -> Option<u128> {
    if c == 0 {
        return None;
    }
    if let Some(p) = a.checked_mul(b) {
        return (p / c).checked_add((up && p % c != 0) as u128);
    }
    let (hi, lo) = mul_wide(a, b);
    if hi >= c {
        return None;
    }
    // Long division of the 256-bit product by c, a bit at a time.
    let (mut rem, mut q) = (hi, 0u128);
    for i in (0..128).rev() {
        let carry = rem >> 127;
        rem = (rem << 1) | ((lo >> i) & 1);
        if carry == 1 || rem >= c {
            rem = rem.wrapping_sub(c);
            q |= 1 << i;
        }
    }
    q.checked_add((up && rem != 0) as u128)
}

/// Grossed up for the fee: what goes in so that `net` is left after it.
fn with_fee(net: u128, fee: u128) -> Option<u128> {
    mul_div(net, FEE_ONE, FEE_ONE - fee, true)
}
/// What is left of `gross` after the fee.
fn less_fee(gross: u128, fee: u128) -> Option<u128> {
    gross.checked_sub(mul_div(gross, fee, FEE_ONE, true)?)
}

/// Quote atoms Orca takes, fee included, to hand over exactly `base` atoms.
pub fn cost_to_buy(p: Pool, base_is_a: bool, base: u128) -> Option<u128> {
    let (l, s) = (p.liquidity, p.sqrt_price);
    let net = if base_is_a {
        // A out, B in: the price (B per A) rises. 1/s' = 1/s - ΔA/L.
        let t = mul_div(base, s, ONE_X64, true)?;
        let s2 = mul_div(l, s, l.checked_sub(t).filter(|d| *d > 0)?, true)?;
        mul_div(l, s2 - s, ONE_X64, true)?
    } else {
        // B out, A in: the price falls. s' = s - ΔB/L.
        let s2 = s.checked_sub(mul_div(base, ONE_X64, l, true)?).filter(|x| *x > 0)?;
        mul_div(mul_div(l, s - s2, s2, true)?, ONE_X64, s, true)?
    };
    with_fee(net, p.fee_rate)
}

/// Quote atoms Orca pays, fee taken, for exactly `base` atoms in.
pub fn proceeds_of_sale(p: Pool, base_is_a: bool, base: u128) -> Option<u128> {
    let (l, s) = (p.liquidity, p.sqrt_price);
    let net = less_fee(base, p.fee_rate)?;
    if base_is_a {
        // A in, B out: the price falls. s' = L·s / (L + ΔA·s).
        let s2 = mul_div(l, s, l.checked_add(mul_div(net, s, ONE_X64, false)?)?, true)?;
        mul_div(l, s - s2, ONE_X64, false)
    } else {
        // B in, A out: the price rises. s' = s + ΔB/L.
        let s2 = s.checked_add(mul_div(net, ONE_X64, l, false)?)?;
        mul_div(mul_div(l, s2 - s, s2, false)?, ONE_X64, s, false)
    }
}

/// Orders on the leftover side, most tolerant first: `(index, units, limit)`.
/// The largest group from the front that Orca can fill at one price inside
/// every member's tolerance, never splitting orders at the same limit.
/// Returns how many orders from the front take part (0: none).
pub fn tolerated(p: Pool, base_is_a: bool, buy: bool, lot: u128, sorted: &[(usize, u64, u64)]) -> usize {
    // Where a group may end: after the last of a run of equal limits.
    let ends: Vec<usize> = (1..=sorted.len()).filter(|&k| k == sorted.len() || sorted[k].2 != sorted[k - 1].2).collect();
    let fits = |k: usize| -> bool {
        let units: u128 = sorted[..k].iter().map(|x| x.1 as u128).sum();
        // The strictest limit in the group, in quote atoms per lot: all of it
        // at that price is what the group as a whole accepts.
        let bound = units * sorted[k - 1].2 as u128;
        if buy {
            cost_to_buy(p, base_is_a, units * lot).is_some_and(|c| c <= bound)
        } else {
            proceeds_of_sale(p, base_is_a, units * lot).is_some_and(|g| g >= bound)
        }
    };
    // Fewer, more tolerant orders fit at least as well as more: search.
    let (mut lo, mut hi) = (0usize, ends.len());
    while lo < hi {
        let mid = (lo + hi).div_ceil(2);
        if fits(ends[mid - 1]) {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    if lo == 0 { 0 } else { ends[lo - 1] }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wide_division_matches_narrow() {
        for (a, b, c) in [(7u128, 9u128, 4u128), (u64::MAX as u128, u64::MAX as u128, 3), (1 << 100, 1 << 60, 1 << 90), (u128::MAX, 2, u128::MAX)] {
            let want = (a as f64) * (b as f64) / (c as f64);
            let got = mul_div(a, b, c, false).unwrap() as f64;
            // Rounded down: within one unit, or within float precision.
            assert!(got <= want && (want - got <= 1.0 || (want - got) / want < 1e-12), "{a}·{b}/{c}: {got} vs {want}");
        }
        assert_eq!(mul_div(u128::MAX, 2, u128::MAX, false), Some(2));
        assert_eq!(mul_div(u128::MAX, u128::MAX, 1, false), None);
        assert_eq!(mul_div(10, 10, 3, true), Some(34));
    }

    /// A pool at price 1 (B per A), deep enough that small swaps barely move it.
    const P: Pool = Pool { liquidity: 1_000_000_000_000, sqrt_price: ONE_X64, fee_rate: 10_000 };

    #[test]
    fn small_swaps_cost_the_price_plus_the_fee() {
        // 1_000 atoms at price 1 with a 1% fee: about 1_010 in, about 990 out.
        for base_is_a in [true, false] {
            let c = cost_to_buy(P, base_is_a, 1_000).unwrap();
            let g = proceeds_of_sale(P, base_is_a, 1_000).unwrap();
            assert!((1_010..=1_012).contains(&c), "cost {c}");
            assert!((988..=990).contains(&g), "proceeds {g}");
        }
    }

    #[test]
    fn bigger_swaps_cost_more_per_unit() {
        let small = cost_to_buy(P, true, 1_000_000).unwrap() as f64 / 1e6;
        let big = cost_to_buy(P, true, 100_000_000_000).unwrap() as f64 / 1e11;
        assert!(big > small, "{big} vs {small}");
        assert_eq!(cost_to_buy(P, true, P.liquidity), None, "can't take the whole side");
    }

    #[test]
    fn the_most_tolerant_orders_that_orca_can_fill() {
        // Buys of 10 lots of 1_000 atoms, limits per lot: 1_100, 1_050, 1_005.
        // Orca charges about 1_010 a lot: the first two fit, the third doesn't.
        let orders = [(0, 10, 1_100), (1, 10, 1_050), (2, 10, 1_005)];
        assert_eq!(tolerated(P, true, true, 1_000, &orders), 2);
        // Nobody tolerates the fee.
        assert_eq!(tolerated(P, true, true, 1_000, &[(0, 10, 1_001)]), 0);
        // Equal limits go in or out together.
        assert_eq!(tolerated(P, true, true, 1_000, &[(0, 10, 1_100), (1, 10, 1_005), (2, 10, 1_005)]), 1);
        // Sells, least demanding first: 950 and 985 fit Orca's ~990, 995 doesn't.
        assert_eq!(tolerated(P, false, false, 1_000, &[(0, 10, 950), (1, 10, 985), (2, 10, 995)]), 2);
    }
}
