mod common;
use common::*;
use solana_signer::Signer;

// Market from world(): 4-2-2, lots of 0.01 base, 0.01 SOL bond.
// Batch 10: commit slots 38..42 (38, 39 leader A; 40, 41 leader B), reveal 42..44.
const B: u64 = 10;

fn buy(size: u64, limit: u64, salt: u8) -> Order {
    Order { side: BUY, size, limit, salt: [salt; 32] }
}

#[test]
fn seals_only_inside_the_window() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let o = buy(150, 1_420_000, 1); // 1.5 base at 1.42 quote per lot
    w.svm.warp_to_slot(37);
    let e = w.commit(&alice, B, &o).unwrap_err();
    assert!(e.contains("NotCommitting"), "{e}");
    w.svm.warp_to_slot(42);
    assert!(w.commit(&alice, B, &o).unwrap_err().contains("NotCommitting"));
    w.svm.warp_to_slot(39);
    let before = w.svm.get_balance(&alice.pubkey()).unwrap();
    w.commit(&alice, B, &o).unwrap();
    // The bond (0.01 SOL) sits in the batch; the rest of what she paid is rent.
    assert!(before - w.svm.get_balance(&alice.pubkey()).unwrap() >= SOL / 100);
    assert!(w.svm.get_balance(&w.batch(B)).unwrap() >= SOL / 100);
}

#[test]
fn opens_after_the_window_and_locks_its_funds() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let o = buy(150, 1_420_000, 1);
    w.svm.warp_to_slot(39);
    w.commit(&alice, B, &o).unwrap();

    w.svm.warp_to_slot(41);
    assert!(w.reveal(&alice, B, &o).unwrap_err().contains("NotRevealing"));

    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    // Wrong salt: the hash doesn't match.
    let c = w.commitment(&alice.pubkey(), &w.hash(&alice.pubkey(), &o));
    let e = w.reveal_as(&alice, B, c, &buy(150, 1_420_000, 2)).unwrap_err();
    assert!(e.contains("HashMismatch"), "{e}");
    // Same order, different limit: also refused.
    assert!(w.reveal_as(&alice, B, c, &buy(150, 1_000_000, 1)).unwrap_err().contains("HashMismatch"));

    let before = w.svm.get_balance(&alice.pubkey()).unwrap();
    w.reveal(&alice, B, &o).unwrap();
    assert_eq!(w.escrow(&w.quote), 150 * 1_420_000, "size × limit locked");
    let v = vault_of(&w.market, &alice.pubkey());
    assert_eq!(balance(&w.svm, &vault_token(&v, &w.quote)), 1_000_000_000 - 150 * 1_420_000);
    // Bond back, less the fee.
    assert!(w.svm.get_balance(&alice.pubkey()).unwrap() + 10_000 > before + SOL / 100);
    assert!(w.reveal(&alice, B, &o).unwrap_err().contains("AlreadyOpen"));
}

#[test]
fn an_order_the_vault_cannot_cover_does_not_open() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000); // 1 quote
    let o = buy(150, 1_420_000, 1); // needs 213 quote
    w.svm.warp_to_slot(39);
    w.commit(&alice, B, &o).unwrap();
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    let e = w.reveal(&alice, B, &o).unwrap_err();
    assert!(e.contains("insufficient funds"), "{e}");
    assert_eq!(w.escrow(&w.quote), 0);
}

#[test]
fn a_batch_with_one_leader_left_does_not_open() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let o = buy(10, 1_420_000, 1);
    w.svm.warp_to_slot(40);
    w.commit(&alice, B, &o).unwrap();
    w.svm.warp_to_slot(42);
    // Leader A's slots 38 and 39 never made it onto this fork.
    produced(&mut w.svm, (30..38).chain(40..42));
    let e = w.reveal(&alice, B, &o).unwrap_err();
    assert!(e.contains("BatchRolls"), "{e}");
    // One slot from each leader is enough.
    produced(&mut w.svm, (30..38).chain(39..41));
    w.reveal(&alice, B, &o).unwrap();
}

#[test]
fn nobody_can_open_your_order_as_theirs() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let mallory = w.trader(0, 1_000_000_000);
    let o = buy(10, 1_420_000, 1);
    w.svm.warp_to_slot(39);
    let c = w.commit(&alice, B, &o).unwrap();
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    // Mallory knows the order (say Alice revealed it) and points at her commitment.
    let e = w.reveal_as(&mallory, B, c, &o).unwrap_err();
    assert!(e.contains("ConstraintHasOne"), "{e}");
}
