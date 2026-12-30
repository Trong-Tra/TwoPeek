mod common;
use common::*;

// The market sits on TwoPeek's real devnet tSOL/tUSDC Orca pool (about 60
// USDC per SOL, i.e. ~600_000 quote atoms per 0.01-SOL lot), running Orca's
// real program. Batch 10: commit 38..42, reveal 42..44, settle at 44, route
// within 44..84.
const B: u64 = 10;
const LOT: u64 = SOL / 100;

fn o(side: u8, size: u64, limit: u64, salt: u8) -> Order {
    Order { side, size, limit, salt: [salt; 32] }
}

/// Seals, opens and settles one batch of `orders` (one trader each).
fn run(w: &mut World, orders: &[Order]) -> Vec<(solana_keypair::Keypair, anchor_lang::prelude::Pubkey)> {
    let mut people = vec![];
    for (i, x) in orders.iter().enumerate() {
        let t = if x.side == BUY { w.trader(0, 1_000_000_000) } else { w.trader(10 * SOL, 0) };
        w.svm.warp_to_slot(if i % 2 == 0 { 39 } else { 40 });
        let c = w.commit(&t, B, x).unwrap();
        people.push((t, c));
    }
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    for ((t, _), x) in people.iter().zip(orders) {
        w.reveal(t, B, x).unwrap();
    }
    w.svm.warp_to_slot(44);
    let k = user(&mut w.svm);
    w.settle(&k, B).unwrap();
    people
}

#[test]
fn unmatched_buys_fill_on_orca_at_one_price_within_their_limits() {
    let mut w = world();
    let pool = w.pool_price_per_lot();
    assert!((550_000.0..650_000.0).contains(&pool), "fixture pool at {pool}");
    // Alice wants 100 lots up to 65/SOL; Carol sells 40 at 59. Batch price 65
    // (excess demand takes the higher tie), 40 match, 60 are left over.
    let orders = [o(BUY, 100, 650_000, 1), o(SELL, 40, 590_000, 2)];
    let people = run(&mut w, &orders);
    let st = w.batch_state(B);
    assert_eq!((st.price, st.volume, st.long_side), (650_000, 40, BUY));

    let keeper = user(&mut w.svm);
    w.route(&keeper, B).unwrap();
    let st = w.batch_state(B);
    let a = st.orders[0];
    assert_eq!(a.routed_base, 60 * LOT, "exactly the missing 60 lots");
    let per_lot = a.routed_quote as f64 / 60.0;
    println!("buy: pool {pool:.0} per lot, routed at {per_lot:.0} per lot, limit 650000");
    // One Orca price, near the pool's, fee included, and inside Alice's limit.
    assert!(per_lot <= 650_000.0 && per_lot > pool, "routed at {per_lot} per lot, pool {pool}");
    assert_eq!(st.route_by, 0);
    assert!(w.route(&keeper, B).unwrap_err().contains("NothingToRoute"), "only once");

    for (t, c) in &people {
        w.claim(&keeper, &solana_signer::Signer::pubkey(t), B, *c).unwrap();
    }
    let (alice, carol) = (solana_signer::Signer::pubkey(&people[0].0), solana_signer::Signer::pubkey(&people[1].0));
    assert_eq!(w.held(&alice), (100 * LOT, 1_000_000_000 - 40 * 650_000 - a.routed_quote));
    assert_eq!(w.held(&carol), (10 * SOL - 40 * LOT, 40 * 650_000));
    // Escrow keeps at most rounding dust.
    assert!(w.escrow(&w.base) < 10 && w.escrow(&w.quote) < 10, "dust {} {}", w.escrow(&w.base), w.escrow(&w.quote));
}

#[test]
fn a_batch_of_only_sellers_routes_all_of_it() {
    let mut w = world();
    let pool = w.pool_price_per_lot();
    // Two sellers, no buyers: no batch price, everything goes to Orca, at one
    // price that keeps the stricter limit (57/SOL).
    let orders = [o(SELL, 30, 550_000, 1), o(SELL, 20, 570_000, 2)];
    let people = run(&mut w, &orders);
    let st = w.batch_state(B);
    assert_eq!((st.price, st.long_side), (0, SELL));
    let keeper = user(&mut w.svm);
    w.route(&keeper, B).unwrap();
    let st = w.batch_state(B);
    let (x, y) = (st.orders[0], st.orders[1]);
    assert_eq!((x.routed_base, y.routed_base), (30 * LOT, 20 * LOT));
    let (px, py) = (x.routed_quote as f64 / 30.0, y.routed_quote as f64 / 20.0);
    println!("sell: pool {pool:.0} per lot, routed at {px:.0} and {py:.0} per lot, strictest limit 570000");
    assert!((px - py).abs() < 1.0, "one price: {px} vs {py}");
    assert!(px >= 570_000.0 && px < pool, "sold at {px} per lot, pool {pool}");
    for (t, c) in &people {
        w.claim(&keeper, &solana_signer::Signer::pubkey(t), B, *c).unwrap();
    }
    let seller = solana_signer::Signer::pubkey(&people[0].0);
    assert_eq!(w.held(&seller), (10 * SOL - 30 * LOT, x.routed_quote));
}

#[test]
fn when_orca_is_past_every_limit_nothing_routes_and_funds_unlock() {
    let mut w = world();
    // A lone buy at 40/SOL: the pool (~60) is already above it.
    let orders = [o(BUY, 10, 400_000, 1)];
    let people = run(&mut w, &orders);
    let keeper = user(&mut w.svm);
    w.route(&keeper, B).unwrap();
    let st = w.batch_state(B);
    assert_eq!((st.route_by, st.orders[0].routed_base), (0, 0));
    w.claim(&keeper, &solana_signer::Signer::pubkey(&people[0].0), B, people[0].1).unwrap();
    assert_eq!(w.held(&solana_signer::Signer::pubkey(&people[0].0)), (0, 1_000_000_000));
}

#[test]
fn routing_waits_for_settle_and_closes_after_its_window() {
    let mut w = world();
    let orders = [o(BUY, 10, 650_000, 1)];
    let people = run(&mut w, &orders);
    let keeper = user(&mut w.svm);
    w.svm.warp_to_slot(84);
    assert!(w.route(&keeper, B).unwrap_err().contains("NothingToRoute"));
    // Past the window the order just unlocks.
    w.claim(&keeper, &solana_signer::Signer::pubkey(&people[0].0), B, people[0].1).unwrap();
    assert_eq!(w.held(&solana_signer::Signer::pubkey(&people[0].0)), (0, 1_000_000_000));
}

#[test]
fn an_order_orca_cant_serve_is_left_out_and_the_rest_still_route() {
    let mut w = world();
    let pool = w.pool_price_per_lot();
    // Alice tolerates 65/SOL. Bob tolerates only 0.2% over the pool's price,
    // less than Orca's 1% fee: Orca can't serve him, but that mustn't stop Alice.
    let tight = (pool * 1.002) as u64;
    let orders = [o(BUY, 20, 650_000, 1), o(BUY, 20, tight, 2)];
    let people = run(&mut w, &orders);
    // What the program will reckon Orca charges for Alice's 20 lots.
    let est = twopeek::quote::cost_to_buy(w.pool(), false, 20 * LOT as u128).unwrap();
    let keeper = user(&mut w.svm);
    w.route(&keeper, B).unwrap();
    let st = w.batch_state(B);
    let (a, b) = (st.orders[0], st.orders[1]);
    assert_eq!((a.routed_base, b.routed_base), (20 * LOT, 0), "Alice routes, Bob is left out");
    println!("estimate {est}, Orca charged {}", a.routed_quote);
    // The estimate never promises better than Orca gives, and is close to it.
    assert!(est as u64 >= a.routed_quote && (est as f64 - a.routed_quote as f64) / (a.routed_quote as f64) < 1e-4, "estimate {est}, actual {}", a.routed_quote);
    for (t, c) in &people {
        w.claim(&keeper, &solana_signer::Signer::pubkey(t), B, *c).unwrap();
    }
    let bob = solana_signer::Signer::pubkey(&people[1].0);
    assert_eq!(w.held(&bob), (0, 1_000_000_000), "Bob's tokens come back whole");
}

#[test]
fn a_lone_order_that_tolerates_less_than_the_fee_does_not_route() {
    let mut w = world();
    let pool = w.pool_price_per_lot();
    let orders = [o(BUY, 10, (pool * 1.005) as u64, 1)];
    let people = run(&mut w, &orders);
    let keeper = user(&mut w.svm);
    w.route(&keeper, B).unwrap();
    assert_eq!(w.batch_state(B).orders[0].routed_base, 0);
    w.claim(&keeper, &solana_signer::Signer::pubkey(&people[0].0), B, people[0].1).unwrap();
    assert_eq!(w.held(&solana_signer::Signer::pubkey(&people[0].0)), (0, 1_000_000_000));
}
