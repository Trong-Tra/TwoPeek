mod common;
use common::*;
use solana_signer::Signer;

#[test]
fn deposit_and_withdraw_your_own_funds() {
    let mut w = world();
    let alice = user(&mut w.svm);
    let mint = w.quote;
    let her_usdc = wallet(&mut w.svm, &w.payer, &mint, &alice.pubkey(), 1_000_000_000);
    let vault = w.open_vault(&alice);

    let m = w.moves(&alice.pubkey(), &vault, &mint, &her_usdc);
    send(&mut w.svm, &[ix(m, twopeek::instruction::Deposit { amount: 600_000_000 })], &alice, &[]).unwrap();
    assert_eq!(balance(&w.svm, &vault_token(&vault, &mint)), 600_000_000);
    assert_eq!(balance(&w.svm, &her_usdc), 400_000_000);

    let m = w.moves(&alice.pubkey(), &vault, &mint, &her_usdc);
    send(&mut w.svm, &[ix(m, twopeek::instruction::Withdraw { amount: 250_000_000 })], &alice, &[]).unwrap();
    assert_eq!(balance(&w.svm, &vault_token(&vault, &mint)), 350_000_000);
    assert_eq!(balance(&w.svm, &her_usdc), 650_000_000);
}

#[test]
fn nobody_else_can_withdraw_from_your_vault() {
    let mut w = world();
    let alice = user(&mut w.svm);
    let mallory = user(&mut w.svm);
    let mint = w.quote;
    let her_usdc = wallet(&mut w.svm, &w.payer, &mint, &alice.pubkey(), 1_000_000);
    let his_usdc = wallet(&mut w.svm, &w.payer, &mint, &mallory.pubkey(), 0);
    let vault = w.open_vault(&alice);
    let m = w.moves(&alice.pubkey(), &vault, &mint, &her_usdc);
    send(&mut w.svm, &[ix(m, twopeek::instruction::Deposit { amount: 1_000_000 })], &alice, &[]).unwrap();

    // Mallory signs and names Alice's vault: the vault's seeds use the signer, so it doesn't match.
    let m = w.moves(&mallory.pubkey(), &vault, &mint, &his_usdc);
    let e = send(&mut w.svm, &[ix(m, twopeek::instruction::Withdraw { amount: 1 })], &mallory, &[]).unwrap_err();
    assert!(e.contains("ConstraintSeeds"), "{e}");

    // Alice signs but sends to Mallory's account: withdrawals only go to the owner's own account.
    let m = w.moves(&alice.pubkey(), &vault, &mint, &his_usdc);
    let e = send(&mut w.svm, &[ix(m, twopeek::instruction::Withdraw { amount: 1 })], &alice, &[]).unwrap_err();
    assert!(e.contains("ConstraintTokenOwner"), "{e}");

    assert_eq!(balance(&w.svm, &vault_token(&vault, &mint)), 1_000_000);
    assert_eq!(balance(&w.svm, &his_usdc), 0);
}

#[test]
fn a_market_needs_a_two_leader_schedule() {
    // The happy path ran in world(); a bad schedule is refused.
    let w = world();
    let m: twopeek::state::Market = {
        let data = w.svm.get_account(&w.market).unwrap().data;
        anchor_lang::AccountDeserialize::try_deserialize(&mut data.as_slice()).unwrap()
    };
    assert_eq!((m.leader_span, m.per_leader, m.reveal_len), (4, 2, 2));
    assert!(!twopeek::schedule::Schedule { leader_span: 4, per_leader: 5, reveal_len: 2 }.is_valid());
}
