mod common;
use common::*;
use anchor_lang::prelude::Pubkey;
use solana_signer::Signer;

const B: u64 = 10; // commit 38..42, reveal 42..44

fn buy(size: u64, limit: u64, salt: u8) -> Order {
    Order { side: BUY, size, limit, salt: [salt; 32] }
}

#[test]
fn a_trading_key_seals_and_opens_your_order_from_your_wallet() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let key = user(&mut w.svm);
    w.set_key(&alice, key.pubkey()).unwrap();
    let o = buy(150, 1_420_000, 1);
    w.svm.warp_to_slot(39);
    let c = w.commit_by(&key, &alice.pubkey(), B, &o).unwrap();
    assert_eq!(w.commitment_state(&c).payer, key.pubkey(), "the key put up the bond");

    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    let (base, quote) = w.wallet_of(&alice.pubkey());
    let before = w.svm.get_balance(&key.pubkey()).unwrap();
    w.reveal_by(&key, &alice.pubkey(), key.pubkey(), base, quote, B, c, &o).unwrap();
    assert_eq!(w.held(&alice.pubkey()).1, 1_000_000_000 - 150 * 1_420_000, "funds came from Alice's own wallet");
    assert!(w.svm.get_balance(&key.pubkey()).unwrap() + 10_000 > before + SOL / 100, "bond back to the key");
}

#[test]
fn only_you_or_your_key_can_act_for_you() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let key = user(&mut w.svm);
    let mallory = user(&mut w.svm);
    w.set_key(&alice, key.pubkey()).unwrap();
    let o = buy(10, 1_420_000, 1);
    w.svm.warp_to_slot(39);
    let e = w.commit_by(&mallory, &alice.pubkey(), B, &o).unwrap_err();
    assert!(e.contains("NotYours"), "{e}");

    // Once Alice clears her key, it can't seal for her either.
    w.set_key(&alice, Pubkey::default()).unwrap();
    let e = w.commit_by(&key, &alice.pubkey(), B, &o).unwrap_err();
    assert!(e.contains("NotYours"), "{e}");
    // Her own wallet still can.
    w.commit(&alice, B, &o).unwrap();

    // Nobody but Alice can set her key: the record's seeds use the signer.
    let e = w.set_key(&mallory, mallory.pubkey());
    assert!(e.is_ok(), "Mallory sets her own, not Alice's");
    assert_ne!(trader_of(&mallory.pubkey()), trader_of(&alice.pubkey()));
}

#[test]
fn an_order_beyond_the_approval_does_not_open() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let (_, quote) = w.wallet_of(&alice.pubkey());
    // She holds 1000 quote but approved only 100; the order needs 213.
    w.approve(&alice, &quote, 100_000_000);
    let o = buy(150, 1_420_000, 1);
    w.svm.warp_to_slot(39);
    w.commit(&alice, B, &o).unwrap();
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    let e = w.reveal(&alice, B, &o).unwrap_err();
    assert!(e.contains("NotEnough"), "{e}");
    w.approve(&alice, &quote, 213_000_000);
    w.reveal(&alice, B, &o).unwrap();
    assert_eq!(w.held(&alice.pubkey()).1, 1_000_000_000 - 213_000_000);
}

#[test]
fn a_claim_pays_only_the_owners_own_wallet() {
    let mut w = world();
    let alice = w.trader(0, 1_000_000_000);
    let bob = w.trader(SOL, 0);
    let mallory = w.trader(0, 0);
    let (a, b) = (buy(10, 1_400_000, 1), Order { side: SELL, size: 10, limit: 1_400_000, salt: [2; 32] });
    w.svm.warp_to_slot(39);
    let ca = w.commit(&alice, B, &a).unwrap();
    w.commit(&bob, B, &b).unwrap();
    w.svm.warp_to_slot(42);
    produced(&mut w.svm, 30..42);
    w.reveal(&alice, B, &a).unwrap();
    w.reveal(&bob, B, &b).unwrap();
    w.svm.warp_to_slot(44);
    let keeper = user(&mut w.svm);
    w.settle(&keeper, B).unwrap();
    w.svm.warp_to_slot(44 + 41);

    // Mallory claims Alice's order into her own token accounts: refused.
    let real = w.wallets[&alice.pubkey()];
    w.wallets.insert(alice.pubkey(), w.wallet_of(&mallory.pubkey()));
    let e = w.claim(&mallory, &alice.pubkey(), B, ca).unwrap_err();
    assert!(e.contains("ConstraintTokenOwner"), "{e}");
    w.wallets.insert(alice.pubkey(), real);
    w.claim(&mallory, &alice.pubkey(), B, ca).unwrap();
    assert_eq!(w.held(&alice.pubkey()).0, 10 * (SOL / 100));
}

#[test]
fn one_pool_backs_markets_with_different_windows() {
    let mut w = world();
    let fx = fixture();
    let pool = key(&fx.accounts["whirlpool"].address);
    let (base, quote) = (w.base, w.quote);
    let wide = pda(&[b"market", base.as_ref(), quote.as_ref(), pool.as_ref(), &[4, 4, 6]]);
    assert_ne!(wide, w.market);
    let accounts = twopeek::accounts::InitMarket {
        payer: w.payer.pubkey(),
        base_mint: base,
        quote_mint: quote,
        pool,
        market: wide,
        base_escrow: pda(&[b"escrow", wide.as_ref(), base.as_ref()]),
        quote_escrow: pda(&[b"escrow", wide.as_ref(), quote.as_ref()]),
        token_program: anchor_spl::token::spl_token::ID,
        system_program: anchor_lang::system_program::ID,
    };
    let data = twopeek::instruction::InitMarket { base_lot: SOL / 100, leader_span: 4, per_leader: 4, reveal_len: 6, bond: SOL / 100 };
    send(&mut w.svm, &[ix(accounts, data)], &w.payer, &[]).unwrap();
    let m: twopeek::state::Market = anchor_lang::AccountDeserialize::try_deserialize(&mut w.svm.get_account(&wide).unwrap().data.as_slice()).unwrap();
    assert_eq!((m.per_leader, m.reveal_len), (4, 6));
}

#[test]
fn a_market_needs_a_two_leader_schedule() {
    let w = world();
    let m: twopeek::state::Market = {
        let data = w.svm.get_account(&w.market).unwrap().data;
        anchor_lang::AccountDeserialize::try_deserialize(&mut data.as_slice()).unwrap()
    };
    assert_eq!((m.leader_span, m.per_leader, m.reveal_len), (4, 2, 2));
    assert!(!twopeek::schedule::Schedule { leader_span: 4, per_leader: 5, reveal_len: 2 }.is_valid());
}
