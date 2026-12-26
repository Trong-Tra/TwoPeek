//! LiteSVM harness: load the built program, make mints and token accounts,
//! send instructions. Run `anchor build` first so target/deploy/twopeek.so exists.
#![allow(dead_code)]
use anchor_lang::prelude::Pubkey;
use anchor_lang::solana_program::instruction::Instruction;
use anchor_lang::solana_program::system_instruction;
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

pub fn ix(accounts: impl ToAccountMetas, data: impl InstructionData) -> Instruction {
    Instruction { program_id: twopeek::ID, accounts: accounts.to_account_metas(None), data: data.data() }
}

pub fn new_mint(svm: &mut LiteSVM, payer: &Keypair, decimals: u8) -> Pubkey {
    let m = Keypair::new();
    let rent = svm.minimum_balance_for_rent_exemption(spl_token::state::Mint::LEN);
    let ixs = [
        system_instruction::create_account(&payer.pubkey(), &m.pubkey(), rent, spl_token::state::Mint::LEN as u64, &spl_token::ID),
        spl_token::instruction::initialize_mint2(&spl_token::ID, &m.pubkey(), &payer.pubkey(), None, decimals).unwrap(),
    ];
    send(svm, &ixs, payer, &[&m]).unwrap();
    m.pubkey()
}

/// A plain token account for `owner`, filled with `amount` (payer is the mint authority).
pub fn wallet(svm: &mut LiteSVM, payer: &Keypair, mint: &Pubkey, owner: &Pubkey, amount: u64) -> Pubkey {
    let a = Keypair::new();
    let rent = svm.minimum_balance_for_rent_exemption(spl_token::state::Account::LEN);
    let mut ixs = vec![
        system_instruction::create_account(&payer.pubkey(), &a.pubkey(), rent, spl_token::state::Account::LEN as u64, &spl_token::ID),
        spl_token::instruction::initialize_account3(&spl_token::ID, &a.pubkey(), mint, owner).unwrap(),
    ];
    if amount > 0 {
        ixs.push(spl_token::instruction::mint_to(&spl_token::ID, mint, &a.pubkey(), &payer.pubkey(), &[], amount).unwrap());
    }
    send(svm, &ixs, payer, &[&a]).unwrap();
    a.pubkey()
}

pub fn balance(svm: &LiteSVM, token: &Pubkey) -> u64 {
    spl_token::state::Account::unpack(&svm.get_account(token).unwrap().data).unwrap().amount
}

pub fn user(svm: &mut LiteSVM) -> Keypair {
    let k = Keypair::new();
    svm.airdrop(&k.pubkey(), 10 * SOL).unwrap();
    k
}

pub fn vault_of(market: &Pubkey, owner: &Pubkey) -> Pubkey {
    pda(&[b"vault", market.as_ref(), owner.as_ref()])
}

pub fn vault_token(vault: &Pubkey, mint: &Pubkey) -> Pubkey {
    pda(&[b"vault_token", vault.as_ref(), mint.as_ref()])
}

/// A fresh chain with the program, two mints (base 9 decimals, quote 6) and a
/// 4-2-2 market with 0.01-base lots and a 0.01 SOL bond.
pub fn world() -> World {
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(twopeek::ID, concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/test-sbf/twopeek.so")).unwrap();
    let payer = Keypair::new();
    svm.airdrop(&payer.pubkey(), 100 * SOL).unwrap();
    let base = new_mint(&mut svm, &payer, 9);
    let quote = new_mint(&mut svm, &payer, 6);
    let market = pda(&[b"market", base.as_ref(), quote.as_ref()]);
    let accounts = twopeek::accounts::InitMarket {
        payer: payer.pubkey(),
        base_mint: base,
        quote_mint: quote,
        market,
        base_escrow: pda(&[b"escrow", market.as_ref(), base.as_ref()]),
        quote_escrow: pda(&[b"escrow", market.as_ref(), quote.as_ref()]),
        token_program: spl_token::ID,
        system_program: anchor_lang::system_program::ID,
    };
    let data = twopeek::instruction::InitMarket { base_lot: SOL / 100, leader_span: 4, per_leader: 2, reveal_len: 2, bond: SOL / 100 };
    send(&mut svm, &[ix(accounts, data)], &payer, &[]).unwrap();
    World { svm, payer, base, quote, market }
}

impl World {
    pub fn open_vault(&mut self, owner: &Keypair) -> Pubkey {
        let vault = vault_of(&self.market, &owner.pubkey());
        let accounts = twopeek::accounts::OpenVault {
            owner: owner.pubkey(),
            market: self.market,
            base_mint: self.base,
            quote_mint: self.quote,
            vault,
            vault_base: vault_token(&vault, &self.base),
            vault_quote: vault_token(&vault, &self.quote),
            token_program: spl_token::ID,
            system_program: anchor_lang::system_program::ID,
        };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::OpenVault {})], owner, &[]).unwrap();
        vault
    }

    pub fn moves(&self, owner: &Pubkey, vault: &Pubkey, mint: &Pubkey, owner_token: &Pubkey) -> twopeek::accounts::Move {
        twopeek::accounts::Move {
            owner: *owner,
            market: self.market,
            vault: *vault,
            mint: *mint,
            vault_token: vault_token(vault, mint),
            owner_token: *owner_token,
            token_program: spl_token::ID,
        }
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
        let hash = self.hash(&owner.pubkey(), o);
        let commitment = self.commitment(&owner.pubkey(), &hash);
        let accounts = twopeek::accounts::Commit {
            owner: owner.pubkey(),
            market: self.market,
            vault: vault_of(&self.market, &owner.pubkey()),
            batch: self.batch(batch_id),
            commitment,
            system_program: anchor_lang::system_program::ID,
        };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::Commit { batch_id, hash })], owner, &[]).map(|_| commitment)
    }

    pub fn reveal(&mut self, owner: &Keypair, batch_id: u64, o: &Order) -> Result<(), String> {
        let hash = self.hash(&owner.pubkey(), o);
        self.reveal_as(owner, batch_id, self.commitment(&owner.pubkey(), &hash), o)
    }

    pub fn reveal_as(&mut self, owner: &Keypair, batch_id: u64, commitment: Pubkey, o: &Order) -> Result<(), String> {
        let vault = vault_of(&self.market, &owner.pubkey());
        let accounts = twopeek::accounts::Reveal {
            owner: owner.pubkey(),
            market: self.market,
            vault,
            vault_base: vault_token(&vault, &self.base),
            vault_quote: vault_token(&vault, &self.quote),
            base_escrow: pda(&[b"escrow", self.market.as_ref(), self.base.as_ref()]),
            quote_escrow: pda(&[b"escrow", self.market.as_ref(), self.quote.as_ref()]),
            batch: self.batch(batch_id),
            commitment,
            slot_hashes: SlotHashes::id(),
            token_program: spl_token::ID,
        };
        let data = twopeek::instruction::Reveal { side: o.side, size: o.size, limit: o.limit, salt: o.salt };
        send(&mut self.svm, &[ix(accounts, data)], owner, &[])
    }

    /// A user with a vault holding `base` and `quote` atoms.
    pub fn trader(&mut self, base: u64, quote: u64) -> Keypair {
        let k = user(&mut self.svm);
        let vault = self.open_vault(&k);
        for (mint, amount) in [(self.base, base), (self.quote, quote)] {
            if amount == 0 {
                continue;
            }
            let wallet = wallet(&mut self.svm, &self.payer, &mint, &k.pubkey(), amount);
            let m = self.moves(&k.pubkey(), &vault, &mint, &wallet);
            send(&mut self.svm, &[ix(m, twopeek::instruction::Deposit { amount })], &k, &[]).unwrap();
        }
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

    /// `by` pays the fee; anyone may claim.
    pub fn claim(&mut self, by: &Keypair, owner: &Pubkey, batch_id: u64, commitment: Pubkey) -> Result<(), String> {
        let vault = vault_of(&self.market, owner);
        let accounts = twopeek::accounts::Claim {
            market: self.market,
            batch: self.batch(batch_id),
            commitment,
            owner: *owner,
            vault,
            vault_base: vault_token(&vault, &self.base),
            vault_quote: vault_token(&vault, &self.quote),
            base_escrow: pda(&[b"escrow", self.market.as_ref(), self.base.as_ref()]),
            quote_escrow: pda(&[b"escrow", self.market.as_ref(), self.quote.as_ref()]),
            token_program: spl_token::ID,
        };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::Claim {})], by, &[])
    }

    pub fn carry(&mut self, owner: &Keypair, from: u64, to: u64, commitment: Pubkey) -> Result<(), String> {
        let accounts = twopeek::accounts::Carry {
            owner: owner.pubkey(),
            market: self.market,
            from: self.batch(from),
            to: self.batch(to),
            commitment,
            system_program: anchor_lang::system_program::ID,
        };
        send(&mut self.svm, &[ix(accounts, twopeek::instruction::Carry { to_batch: to })], owner, &[])
    }

    pub fn held(&self, owner: &Pubkey) -> (u64, u64) {
        let v = vault_of(&self.market, owner);
        (balance(&self.svm, &vault_token(&v, &self.base)), balance(&self.svm, &vault_token(&v, &self.quote)))
    }

    pub fn batch_state(&self, id: u64) -> twopeek::state::Batch {
        let data = self.svm.get_account(&self.batch(id)).unwrap().data;
        anchor_lang::AccountDeserialize::try_deserialize(&mut data.as_slice()).unwrap()
    }
}
