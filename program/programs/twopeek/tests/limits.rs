mod common;
use common::*;
use solana_signer::Signer;

// Batch 10: commit 38..42, reveal 42..44, settle at 44.
const B: u64 = 10;

/// A full batch (32 orders, the cap) with every limit different, so clearing
/// walks the most candidate prices. Settle must fit the default 200k units.
#[test]
fn a_full_batch_settles_within_the_default_compute_budget() {
    let mut w = world();
    let orders: Vec<Order> = (0..32u64)
        .map(|i| {
            let side = if i % 2 == 0 { BUY } else { SELL };
            Order { side, size: 10 + i * 7, limit: 560_000 + i * 2_500, salt: [i as u8; 32] }
        })
        .collect();
    let mut people = vec![];
    for (i, x) in orders.iter().enumerate() {
        let t = if x.side == BUY { w.trader(0, 1_000_000_000) } else { w.trader(10 * SOL, 0) };
        w.svm.warp_to_slot(if i % 2 == 0 { 39 } else { 40 });
        people.push((w.commit(&t, B, x).unwrap(), t));
    }
    // A 33rd order can't seal: a batch holds 32.
    let late = Order { side: BUY, size: 1, limit: 600_000, salt: [99; 32] };
    let t = w.trader(0, 1_000_000_000);
    assert!(w.commit(&t, B, &late).unwrap_err().contains("BatchFull"));
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    for ((_, t), x) in people.iter().zip(&orders) {
        w.reveal(t, B, x).unwrap();
    }
    w.svm.warp_to_slot(44);
    let k = user(&mut w.svm);
    let cu = w.settle_cu(&k, B).unwrap();
    println!("settle, 32 orders: {cu} compute units");
    assert!(cu < 200_000, "settle used {cu}");
    let st = w.batch_state(B);
    assert!(st.volume > 0);
    let keeper = user(&mut w.svm);
    w.svm.warp_to_slot(44 + 40);
    for (c, t) in &people {
        w.claim(&keeper, &t.pubkey(), B, *c).unwrap();
    }
    assert!(w.escrow(&w.base) == 0 && w.escrow(&w.quote) == 0, "escrow left {} {}", w.escrow(&w.base), w.escrow(&w.quote));
}
