mod common;
use common::*;
use solana_signer::Signer;

// 4-2-2, lots of 0.01 base (1e7 atoms), 0.01 SOL bond. Batch 10: commit
// 38..42, reveal 42..44, settle 44..194.
const B: u64 = 10;
const LOT: u64 = SOL / 100;
const BOND: u64 = SOL / 100;

fn o(side: u8, size: u64, limit: u64, salt: u8) -> Order {
    Order { side, size, limit, salt: [salt; 32] }
}

#[test]
fn one_batch_one_price_worked_by_hand() {
    let mut w = world();
    let usdc = 1_000_000_000;
    let alice = w.trader(0, usdc);
    let bob = w.trader(0, usdc);
    let carol = w.trader(2 * SOL, 0);
    let dave = w.trader(0, usdc);
    let (a, b, c, d) = (o(BUY, 100, 1_430_000, 1), o(BUY, 50, 1_420_000, 2), o(SELL, 120, 1_400_000, 3), o(BUY, 10, 1_500_000, 4));

    w.svm.warp_to_slot(39); // leader A's turn
    let ca = w.commit(&alice, B, &a).unwrap();
    let cd = w.commit(&dave, B, &d).unwrap();
    w.svm.warp_to_slot(40); // leader B's turn
    let cb = w.commit(&bob, B, &b).unwrap();
    let cc = w.commit(&carol, B, &c).unwrap();

    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    w.reveal(&alice, B, &a).unwrap();
    w.reveal(&bob, B, &b).unwrap();
    w.reveal(&carol, B, &c).unwrap();
    // Dave never opens his.

    let keeper = user(&mut w.svm);
    assert!(w.settle(&keeper, B).unwrap_err().contains("NotDone"));
    w.svm.warp_to_slot(44);
    let before = w.svm.get_balance(&keeper.pubkey()).unwrap();
    w.settle(&keeper, B).unwrap();
    let st = w.batch_state(B);
    // 1.40 and 1.42 both match 120 with 30 short; demand is in excess, so the higher.
    assert_eq!((st.price, st.volume), (1_420_000, 120));
    assert_eq!(st.orders.iter().map(|x| x.fill).collect::<Vec<_>>(), vec![80, 40, 120]);
    // Dave's bond, split three ways; the lamport left over goes to the settler.
    assert_eq!(st.bond_share, BOND / 3);
    assert_eq!(w.svm.get_balance(&keeper.pubkey()).unwrap() + 5_000, before + 1);

    // Alice and Bob were left 30 lots short, so their claims wait for the
    // Orca step (or its 40-slot window to close); Carol was filled in full.
    assert_eq!(st.route_by, 44 + 40);
    assert!(w.claim(&keeper, &alice.pubkey(), B, ca).unwrap_err().contains("NotDone"));
    w.claim(&keeper, &carol.pubkey(), B, cc).unwrap();
    w.svm.warp_to_slot(84); // nobody routed: they just keep what the batch gave them

    let alice_sol = w.svm.get_balance(&alice.pubkey()).unwrap();
    for (owner, commitment) in [(alice.pubkey(), ca), (bob.pubkey(), cb), (dave.pubkey(), cd)] {
        w.claim(&keeper, &owner, B, commitment).unwrap();
    }
    // Alice: 80 lots at 1.42, the rest of her 143 locked comes back.
    assert_eq!(w.held(&alice.pubkey()), (80 * LOT, usdc - 80 * 1_420_000));
    assert_eq!(w.held(&bob.pubkey()), (40 * LOT, usdc - 40 * 1_420_000));
    assert_eq!(w.held(&carol.pubkey()), (2 * SOL - 120 * LOT, 120 * 1_420_000));
    // Dave's funds never left his wallet; his bond is gone.
    assert_eq!(w.held(&dave.pubkey()), (0, usdc));
    // Escrow holds nothing once everyone has claimed.
    assert_eq!((w.escrow(&w.base), w.escrow(&w.quote)), (0, 0));
    // Alice got her share of Dave's bond and her commitment's rent.
    assert!(w.svm.get_balance(&alice.pubkey()).unwrap() > alice_sol + BOND / 3);
    // A claim closes the commitment, so it can't be claimed twice.
    assert!(w.claim(&keeper, &alice.pubkey(), B, ca).is_err());
}

#[test]
fn if_nobody_settles_in_time_everything_goes_back() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let bob = w.trader(SOL, 0);
    let (a, b) = (o(BUY, 10, 1_420_000, 1), o(SELL, 10, 1_400_000, 2));
    w.svm.warp_to_slot(39);
    let ca = w.commit(&alice, B, &a).unwrap();
    let cb = w.commit(&bob, B, &b).unwrap();
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    w.reveal(&alice, B, &a).unwrap();
    // Bob never opens.

    let keeper = user(&mut w.svm);
    w.svm.warp_to_slot(100);
    assert!(w.claim(&keeper, &alice.pubkey(), B, ca).unwrap_err().contains("NotDone"));
    w.svm.warp_to_slot(44 + 150);
    assert!(w.settle(&keeper, B).unwrap_err().contains("Expired"));
    let bob_sol = w.svm.get_balance(&bob.pubkey()).unwrap();
    w.claim(&keeper, &alice.pubkey(), B, ca).unwrap();
    w.claim(&keeper, &bob.pubkey(), B, cb).unwrap();
    assert_eq!(w.held(&alice.pubkey()), (0, 1_000_000_000));
    assert_eq!(w.held(&bob.pubkey()), (SOL, 0));
    // Nobody's fault, so even the order that never opened gets its bond back.
    assert!(w.svm.get_balance(&bob.pubkey()).unwrap() >= bob_sol + BOND);
}

#[test]
fn a_rolled_batch_carries_sealed_orders_into_the_next() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let bob = w.trader(SOL, 0);
    let (a, b) = (o(BUY, 10, 1_420_000, 1), o(SELL, 10, 1_400_000, 2));
    w.svm.warp_to_slot(40);
    let ca = w.commit(&alice, B, &a).unwrap();
    let cb = w.commit(&bob, B, &b).unwrap();

    // Leader A's slots fell off the fork: one leader held the whole batch.
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, (30..38).chain(40..42));
    assert!(w.reveal(&alice, B, &a).unwrap_err().contains("BatchRolls"));
    w.svm.warp_to_slot(44);
    let keeper = user(&mut w.svm);
    w.settle(&keeper, B).unwrap();
    assert_eq!(w.batch_state(B).state, twopeek::state::BATCH_ROLLED);

    // Both carry their still-sealed orders to batch 11 (commit 42..46, reveal 46..48).
    // Not into itself, and not backwards.
    assert!(w.carry(&alice, B, B, ca).unwrap_err().contains("ConstraintDuplicateMutableAccount"));
    assert!(w.carry(&alice, B, 9, ca).unwrap_err().contains("NotLater"));
    w.carry(&alice, B, 11, ca).unwrap();
    w.carry(&bob, B, 11, cb).unwrap();
    assert_eq!(w.batch_state(11).commits, 2);

    w.svm.warp_to_slot(46);
    produced(&mut w.svm, 30..46);
    w.reveal_as(&alice, 11, ca, &a).unwrap();
    w.reveal_as(&bob, 11, cb, &b).unwrap();
    w.svm.warp_to_slot(48);
    w.settle(&keeper, 11).unwrap();
    // Balanced: both fill in full. Excess is zero, so the lowest tied price.
    let st = w.batch_state(11);
    assert_eq!((st.price, st.volume), (1_400_000, 10));
    w.claim(&keeper, &alice.pubkey(), 11, ca).unwrap();
    w.claim(&keeper, &bob.pubkey(), 11, cb).unwrap();
    assert_eq!(w.held(&alice.pubkey()), (10 * LOT, 1_000_000_000 - 10 * 1_400_000));
    assert_eq!(w.held(&bob.pubkey()), (SOL - 10 * LOT, 10 * 1_400_000));
}
