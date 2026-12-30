//! LiteSVM harness: load the built program, make mints and token accounts,
//! send instructions. Run `anchor build` first so target/deploy/twopeek.so exists.
#![allow(dead_code)]
use anchor_lang::prelude::Pubkey;
use anchor_lang::solana_program::instruction::Instruction;
use anchor_lang::{InstructionData, ToAccountMetas};
use anchor_spl::token::spl_token;
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_message::Message;
use solana_program_pack::Pack;
use solana_signer::Signer;
use solana_transaction::Transaction;

pub const SOL: u64 = 1_000_000_000;

pub struct World {
    pub svm: LiteSVM,
    pub payer: Keypair,
    pub base: Pubkey,
    pub quote: Pubkey,
    pub market: Pubkey,
    /// Each user's own base and quote token accounts.
    pub wallets: std::collections::HashMap<Pubkey, (Pubkey, Pubkey)>,
}

pub fn pda(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &twopeek::ID).0
}

pub fn send(svm: &mut LiteSVM, ixs: &[Instruction], payer: &Keypair, extra: &[&Keypair]) -> Result<(), String> {
    let mut signers: Vec<&Keypair> = vec![payer];
    signers.extend_from_slice(extra);
    let msg = Message::new(ixs, Some(&payer.pubkey()));
    let tx = Transaction::new(&signers, msg, svm.latest_blockhash());
    let r = svm.send_transaction(tx).map(|_| ()).map_err(|e| format!("{:?}", e.err) + &e.meta.logs.join("\n"));
    svm.expire_blockhash();
    r
}

/// Like `send`, but returns the compute units the transaction used.
pub fn send_cu(svm: &mut LiteSVM, ixs: &[Instruction], payer: &Keypair) -> Result<u64, String> {
    let msg = Message::new(ixs, Some(&payer.pubkey()));
    let tx = Transaction::new(&[payer], msg, svm.latest_blockhash());
    let r = svm.send_transaction(tx).map(|m| m.compute_units_consumed).map_err(|e| format!("{:?}", e.err) + &e.meta.logs.join("\n"));
    svm.expire_blockhash();
    r
}

pub fn ix(accounts: impl ToAccountMetas, data: impl InstructionData) -> Instruction {
    Instruction { program_id: twopeek::ID, accounts: accounts.to_account_metas(None), data: data.data() }
}

/// A token account for `owner` holding `amount`, written straight into the
/// chain (the fixture's mints belong to a devnet wallet, so tests can't mint).
pub fn wallet(svm: &mut LiteSVM, _payer: &Keypair, mint: &Pubkey, owner: &Pubkey, amount: u64) -> Pubkey {
    let a = Pubkey::new_unique();
    let state = spl_token::state::Account { mint: *mint, owner: *owner, amount, state: spl_token::state::AccountState::Initialized, ..Default::default() };
    let mut data = vec![0u8; spl_token::state::Account::LEN];
    spl_token::state::Account::pack(state, &mut data).unwrap();
    let lamports = svm.minimum_balance_for_rent_exemption(data.len());
    svm.set_account(a, solana_account::Account { lamports, data, owner: spl_token::ID, executable: false, rent_epoch: 0 }).unwrap();
    a
}

#[derive(serde::Deserialize)]
pub struct FixtureAccount {
    pub address: String,
    pub account: Option<FixtureData>,
}
#[derive(serde::Deserialize)]
pub struct FixtureData {
    pub lamports: String,
    pub owner: String,
    pub data: String,
}
#[derive(serde::Deserialize)]
pub struct Fixture {
    #[serde(rename = "baseIsA")]
    pub base_is_a: bool,
    pub accounts: std::collections::BTreeMap<String, FixtureAccount>,
}

/// TwoPeek's tSOL/tUSDC Orca pool on devnet, as snapshotted by scripts/orca-fixture.mjs.
pub fn fixture() -> Fixture {
    serde_json::from_str(include_str!("../fixtures/sol-pool.json")).unwrap()
}

pub fn key(s: &str) -> Pubkey {
    s.parse().unwrap()
}

pub fn balance(svm: &LiteSVM, token: &Pubkey) -> u64 {
    spl_token::state::Account::unpack(&svm.get_account(token).unwrap().data).unwrap().amount
}

pub fn user(svm: &mut LiteSVM) -> Keypair {
    let k = Keypair::new();
    svm.airdrop(&k.pubkey(), 10 * SOL).unwrap();
    k
}

/// The address a user's token approvals name, and their trading key's record.
pub fn trader_of(owner: &Pubkey) -> Pubkey {
    pda(&[b"trader", owner.as_ref()])
}

/// A fresh chain with the program, Orca's real program and TwoPeek's devnet
/// tSOL (9 decimals) / tUSDC (6) pool, and a 4-2-2 market on that pool with
/// 0.01-base lots and a 0.01 SOL bond.
pub fn world() -> World {
    use base64::Engine;
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(twopeek::ID, concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/test-sbf/twopeek.so")).unwrap();
    svm.add_program_from_file(twopeek::state::WHIRLPOOL_PROGRAM, concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/fixtures/whirlpool.so")).unwrap();
    // The pool's state comes from devnet, so the clock must be past its last update.
    let mut clock: anchor_lang::prelude::Clock = svm.get_sysvar();
    clock.unix_timestamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64;
    svm.set_sysvar(&clock);
    let fx = fixture();
    for f in fx.accounts.values() {
        if let Some(a) = &f.account {
            let data = base64::engine::general_purpose::STANDARD.decode(&a.data).unwrap();
            let acct = solana_account::Account { lamports: a.lamports.parse().unwrap(), data, owner: key(&a.owner), executable: false, rent_epoch: 0 };
            svm.set_account(key(&f.address), acct).unwrap();
        }
    }
    let (a, b) = (key(&fx.accounts["token_mint_a"].address), key(&fx.accounts["token_mint_b"].address));
    let (base, quote) = if fx.base_is_a { (a, b) } else { (b, a) };
    let pool = key(&fx.accounts["whirlpool"].address);
    let payer = Keypair::new();
    svm.airdrop(&payer.pubkey(), 100 * SOL).unwrap();
    let market = pda(&[b"market", base.as_ref(), quote.as_ref(), pool.as_ref(), &[4, 2, 2]]);
    let accounts = twopeek::accounts::InitMarket {
        payer: payer.pubkey(),
        base_mint: base,
        quote_mint: quote,
        pool,
        market,
        base_escrow: pda(&[b"escrow", market.as_ref(), base.as_ref()]),
        quote_escrow: pda(&[b"escrow", market.as_ref(), quote.as_ref()]),
        token_program: spl_token::ID,
        system_program: anchor_lang::system_program::ID,
    };
    let data = twopeek::instruction::InitMarket { base_lot: SOL / 100, leader_span: 4, per_leader: 2, reveal_len: 2, bond: SOL / 100 };
    send(&mut svm, &[ix(accounts, data)], &payer, &[]).unwrap();
    World { svm, payer, base, quote, market, wallets: Default::default() }
}

impl World {
    /// Sets (or, with the default key, clears) `owner`'s trading key; the wallet signs.
    pub fn set_key(&mut self, owner: &Keypair, key: Pubkey) -> Result<(), String> {
        let accounts = twopeek::accounts::SetKey { owner: owner.pubkey(), trader: trader_of(&owner.pubkey()), system_program: anchor_lang::system_program::ID };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::SetKey { key })], owner, &[])
    }

    /// `owner` lets TwoPeek take up to `amount` from one of their token accounts.
    pub fn approve(&mut self, owner: &Keypair, token: &Pubkey, amount: u64) {
        let i = spl_token::instruction::approve(&spl_token::ID, token, &trader_of(&owner.pubkey()), &owner.pubkey(), &[], amount).unwrap();
        send(&mut self.svm, &[i], owner, &[]).unwrap();
    }

    pub fn wallet_of(&self, owner: &Pubkey) -> (Pubkey, Pubkey) {
        self.wallets[owner]
    }
}

use anchor_lang::prelude::SlotHashes;

pub const BUY: u8 = 0;
pub const SELL: u8 = 1;

/// Says which slots made it onto the chain (the SlotHashes sysvar).
pub fn produced(svm: &mut LiteSVM, slots: impl IntoIterator<Item = u64>) {
    let mut v: Vec<u64> = slots.into_iter().collect();
    v.sort_unstable_by(|a, b| b.cmp(a));
    let entries: Vec<_> = v.into_iter().map(|s| (s, Default::default())).collect();
    svm.set_sysvar(&SlotHashes::new(&entries));
}

pub struct Order {
    pub side: u8,
    pub size: u64,
    pub limit: u64,
    pub salt: [u8; 32],
}

impl World {
    pub fn batch(&self, id: u64) -> Pubkey {
        pda(&[b"batch", self.market.as_ref(), &id.to_le_bytes()])
    }

    pub fn hash(&self, owner: &Pubkey, o: &Order) -> [u8; 32] {
        twopeek::order::order_hash(owner, &self.market, o.side, o.size, o.limit, &o.salt)
    }

    pub fn commitment(&self, owner: &Pubkey, hash: &[u8; 32]) -> Pubkey {
        pda(&[b"commit", self.market.as_ref(), owner.as_ref(), hash])
    }

    pub fn commit(&mut self, owner: &Keypair, batch_id: u64, o: &Order) -> Result<Pubkey, String> {
        self.commit_by(owner, &owner.pubkey(), batch_id, o)
    }

    /// `signer` (the owner or their trading key) seals `owner`'s order.
    pub fn commit_by(&mut self, signer: &Keypair, owner: &Pubkey, batch_id: u64, o: &Order) -> Result<Pubkey, String> {
        let hash = self.hash(owner, o);
        let commitment = self.commitment(owner, &hash);
        let accounts = twopeek::accounts::Commit {
            signer: signer.pubkey(),
            owner: *owner,
            trader: trader_of(owner),
            market: self.market,
            batch: self.batch(batch_id),
            commitment,
            system_program: anchor_lang::system_program::ID,
        };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::Commit { batch_id, hash })], signer, &[]).map(|_| commitment)
    }

    pub fn reveal(&mut self, owner: &Keypair, batch_id: u64, o: &Order) -> Result<(), String> {
        let hash = self.hash(&owner.pubkey(), o);
        self.reveal_as(owner, batch_id, self.commitment(&owner.pubkey(), &hash), o)
    }

    pub fn reveal_as(&mut self, owner: &Keypair, batch_id: u64, commitment: Pubkey, o: &Order) -> Result<(), String> {
        let (base, quote) = self.wallets.get(&owner.pubkey()).copied().unwrap_or_else(|| self.wallets.values().next().copied().unwrap());
        self.reveal_by(owner, &owner.pubkey(), owner.pubkey(), base, quote, batch_id, commitment, o)
    }

    /// The full form: who signs, whose order, who paid the bond, which token accounts.
    #[allow(clippy::too_many_arguments)]
    pub fn reveal_by(&mut self, signer: &Keypair, owner: &Pubkey, payer: Pubkey, owner_base: Pubkey, owner_quote: Pubkey, batch_id: u64, commitment: Pubkey, o: &Order) -> Result<(), String> {
        let accounts = twopeek::accounts::Reveal {
            signer: signer.pubkey(),
            owner: *owner,
            trader: trader_of(owner),
            market: self.market,
            owner_base,
            owner_quote,
            base_escrow: pda(&[b"escrow", self.market.as_ref(), self.base.as_ref()]),
            quote_escrow: pda(&[b"escrow", self.market.as_ref(), self.quote.as_ref()]),
            batch: self.batch(batch_id),
            commitment,
            payer,
            slot_hashes: SlotHashes::id(),
            token_program: spl_token::ID,
        };
        let data = twopeek::instruction::Reveal { side: o.side, size: o.size, limit: o.limit, salt: o.salt };
        send(&mut self.svm, &[ix(accounts, data)], signer, &[])
    }

    /// A user whose wallet holds `base` and `quote` atoms, who has enabled
    /// trading: a trader record and both token accounts approved in full.
    pub fn trader(&mut self, base: u64, quote: u64) -> Keypair {
        let k = user(&mut self.svm);
        let b = wallet(&mut self.svm, &self.payer, &self.base, &k.pubkey(), base);
        let q = wallet(&mut self.svm, &self.payer, &self.quote, &k.pubkey(), quote);
        self.wallets.insert(k.pubkey(), (b, q));
        self.set_key(&k, Pubkey::default()).unwrap();
        self.approve(&k, &b, u64::MAX);
        self.approve(&k, &q, u64::MAX);
        k
    }

    pub fn escrow(&self, mint: &Pubkey) -> u64 {
        balance(&self.svm, &pda(&[b"escrow", self.market.as_ref(), mint.as_ref()]))
    }
}

use anchor_lang::solana_program::sysvar::SysvarId;

impl World {
    pub fn settle(&mut self, settler: &Keypair, batch_id: u64) -> Result<(), String> {
        let accounts = twopeek::accounts::Settle { settler: settler.pubkey(), market: self.market, batch: self.batch(batch_id), slot_hashes: SlotHashes::id() };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::Settle {})], settler, &[])
    }

    pub fn settle_cu(&mut self, settler: &Keypair, batch_id: u64) -> Result<u64, String> {
        let accounts = twopeek::accounts::Settle { settler: settler.pubkey(), market: self.market, batch: self.batch(batch_id), slot_hashes: SlotHashes::id() };
        send_cu(&mut self.svm, &[ix(accounts, twopeek::instruction::Settle {})], settler)
    }

    /// `by` pays the fee; anyone may claim.
    pub fn claim(&mut self, by: &Keypair, owner: &Pubkey, batch_id: u64, commitment: Pubkey) -> Result<(), String> {
        // A closed commitment (claimed already) has no payer left to read.
        let payer = self.svm.get_account(&commitment).filter(|a| !a.data.is_empty()).map_or(*owner, |_| self.commitment_state(&commitment).payer);
        let (owner_base, owner_quote) = self.wallets[owner];
        let accounts = twopeek::accounts::Claim {
            market: self.market,
            batch: self.batch(batch_id),
            commitment,
            owner: *owner,
            payer,
            owner_base,
            owner_quote,
            base_escrow: pda(&[b"escrow", self.market.as_ref(), self.base.as_ref()]),
            quote_escrow: pda(&[b"escrow", self.market.as_ref(), self.quote.as_ref()]),
            token_program: spl_token::ID,
        };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::Claim {})], by, &[])
    }

    pub fn carry(&mut self, owner: &Keypair, from: u64, to: u64, commitment: Pubkey) -> Result<(), String> {
        let accounts = twopeek::accounts::Carry {
            signer: owner.pubkey(),
            owner: owner.pubkey(),
            trader: trader_of(&owner.pubkey()),
            market: self.market,
            from: self.batch(from),
            to: self.batch(to),
            commitment,
            system_program: anchor_lang::system_program::ID,
        };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::Carry { to_batch: to })], owner, &[])
    }

    /// What `owner`'s own wallet holds: (base, quote).
    pub fn held(&self, owner: &Pubkey) -> (u64, u64) {
        let (b, q) = self.wallets[owner];
        (balance(&self.svm, &b), balance(&self.svm, &q))
    }

    pub fn commitment_state(&self, c: &Pubkey) -> twopeek::state::Commitment {
        let data = self.svm.get_account(c).unwrap().data;
        anchor_lang::AccountDeserialize::try_deserialize(&mut data.as_slice()).unwrap()
    }

    pub fn batch_state(&self, id: u64) -> twopeek::state::Batch {
        let data = self.svm.get_account(&self.batch(id)).unwrap().data;
        anchor_lang::AccountDeserialize::try_deserialize(&mut data.as_slice()).unwrap()
    }
}

impl World {
    pub fn route(&mut self, by: &Keypair, batch_id: u64) -> Result<(), String> {
        let fx = fixture();
        let k = |n: &str| key(&fx.accounts[n].address);
        let accounts = twopeek::accounts::RouteLeftover {
            payer: by.pubkey(),
            market: self.market,
            batch: self.batch(batch_id),
            base_escrow: pda(&[b"escrow", self.market.as_ref(), self.base.as_ref()]),
            quote_escrow: pda(&[b"escrow", self.market.as_ref(), self.quote.as_ref()]),
            pool: k("whirlpool"),
            token_mint_a: k("token_mint_a"),
            token_mint_b: k("token_mint_b"),
            token_vault_a: k("token_vault_a"),
            token_vault_b: k("token_vault_b"),
            tick_array_0: k("tick_array_0"),
            tick_array_1: k("tick_array_1"),
            tick_array_2: k("tick_array_2"),
            oracle: k("oracle"),
            memo_program: key("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"),
            whirlpool_program: twopeek::state::WHIRLPOOL_PROGRAM,
            token_program: spl_token::ID,
        };
        let cu = anchor_lang::solana_program::instruction::Instruction {
            program_id: key("ComputeBudget111111111111111111111111111111"),
            accounts: vec![],
            data: { let mut d = vec![2u8]; d.extend_from_slice(&400_000u32.to_le_bytes()); d },
        };
        send(&mut self.svm, &[cu, ix(accounts, twopeek::instruction::RouteLeftover {})], by, &[])
    }

    /// The pool's state now, as the program reads it.
    pub fn pool(&self) -> twopeek::quote::Pool {
        let fx = fixture();
        twopeek::quote::Pool::read(&self.svm.get_account(&key(&fx.accounts["whirlpool"].address)).unwrap().data)
    }

    /// Orca's price now, as quote atoms per lot (the pool has tUSDC as token A).
    pub fn pool_price_per_lot(&self) -> f64 {
        let fx = fixture();
        let d = self.svm.get_account(&key(&fx.accounts["whirlpool"].address)).unwrap().data;
        let s = u128::from_le_bytes(d[65..81].try_into().unwrap()) as f64 / 2f64.powi(64);
        let b_per_a = s * s; // base atoms per quote atom
        (SOL / 100) as f64 / b_per_a
    }
}
