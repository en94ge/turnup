//! TurnUp ("get paid when people turn up"): ticket money sits in a vault (PDA token account) and is released only after
//! enough tickets are checked in at the door. Otherwise buyers can claim refunds.
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

declare_id!("8erFN5YzEY5fWwU3RuTwnUGE122bNYUHxEYwbawCP8ZT");

const BPS: u64 = 10_000;
/// Organizers have 5 days after the event to prove it happened before buyers can refund.
const GRACE_SECS: i64 = 5 * 24 * 60 * 60;

#[program]
pub mod turnup {
    use super::*;

    /// Platform setup (once). `fee_bps` = platform fee in basis points (50 = 0.5%).
    pub fn initialize_config(ctx: Context<InitializeConfig>, fee_bps: u16) -> Result<()> {
        require!(fee_bps <= 1_000, VaultError::BadInput);
        let c = &mut ctx.accounts.config;
        c.authority = ctx.accounts.authority.key();
        c.fee_bps = fee_bps;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    /// Organizer publishes an event. `gate` is the key volunteers use to scan tickets.
    /// `organizers[0]` must be the creator; with 2+ organizers, everyone must approve a payout.
    pub fn create_event(
        ctx: Context<CreateEvent>,
        id: u64,
        price: u64,
        capacity: u32,
        event_time: i64,
        threshold_bps: u16,
        gate: Pubkey,
        organizers: Vec<Pubkey>,
    ) -> Result<()> {
        require!(capacity > 0 && (threshold_bps as u64) <= BPS, VaultError::BadInput);
        require!(!organizers.is_empty() && organizers.len() <= 4, VaultError::BadInput);
        require!(organizers[0] == ctx.accounts.creator.key(), VaultError::BadInput);
        let e = &mut ctx.accounts.event;
        e.id = id;
        e.creator = ctx.accounts.creator.key();
        e.mint = ctx.accounts.mint.key();
        e.gate = gate;
        e.price = price;
        e.capacity = capacity;
        e.sold = 0;
        e.checked_in = 0;
        e.event_time = event_time;
        e.threshold_bps = threshold_bps;
        e.organizers = organizers;
        e.proof_status = 0;
        e.proof_uri = String::new();
        e.cancelled = false;
        e.settled = false;
        e.bump = ctx.bumps.event;
        Ok(())
    }

    /// Guest buys a ticket. Paid events move the price into the vault; free events just register.
    pub fn buy_ticket(ctx: Context<BuyTicket>) -> Result<()> {
        let e = &mut ctx.accounts.event;
        require!(!e.cancelled && !e.settled, VaultError::EventClosed);
        require!(e.sold < e.capacity, VaultError::SoldOut);
        if e.price > 0 {
            let cpi = CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.buyer_ata.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.buyer.to_account_info(),
                },
            );
            token_interface::transfer_checked(cpi, e.price, ctx.accounts.mint.decimals)?;
        }
        let t = &mut ctx.accounts.ticket;
        t.event = e.key();
        t.owner = ctx.accounts.buyer.key();
        t.index = e.sold;
        t.checked_in = false;
        t.refunded = false;
        t.bump = ctx.bumps.ticket;
        e.sold += 1;
        Ok(())
    }

    /// Door scan. Only the gate key or an organizer can check tickets in, and each ticket only once.
    pub fn check_in(ctx: Context<CheckIn>, _index: u32) -> Result<()> {
        let e = &mut ctx.accounts.event;
        let t = &mut ctx.accounts.ticket;
        let s = ctx.accounts.scanner.key();
        require!(s == e.gate || e.organizers.contains(&s), VaultError::NotAllowed);
        require!(!t.checked_in && !t.refunded, VaultError::AlreadyUsed);
        t.checked_in = true;
        e.checked_in += 1;
        Ok(())
    }

    /// An organizer proposes how the money is split. The platform fee is taken first, the
    /// remainder not assigned to others goes to the initiator. Needs the check-in threshold
    /// (or approved proof). A single organizer is approved immediately.
    pub fn propose_withdrawal(ctx: Context<ProposeWithdrawal>, recipients: Vec<Payout>) -> Result<()> {
        let e = &mut ctx.accounts.event;
        let who = ctx.accounts.initiator.key();
        require!(e.organizers.contains(&who), VaultError::NotAllowed);
        require!(!e.cancelled && !e.settled && e.price > 0 && e.sold > 0, VaultError::EventClosed);
        require!(e.unlocked(), VaultError::StillLocked);
        require!(recipients.len() <= 4, VaultError::BadInput);

        let total = (e.sold as u64).checked_mul(e.price).ok_or(VaultError::BadInput)?;
        let fee = total * (ctx.accounts.config.fee_bps as u64) / BPS;
        let distributable = total - fee;

        let mut shares: Vec<Share> = Vec::new();
        let mut sum: u64 = 0;
        for r in recipients.iter() {
            require!(e.organizers.contains(&r.owner), VaultError::NotAllowed);
            require!(!shares.iter().any(|s| s.owner == r.owner), VaultError::BadInput);
            sum = sum.checked_add(r.amount).ok_or(VaultError::BadInput)?;
            shares.push(Share { owner: r.owner, amount: r.amount, claimed: false });
        }
        require!(sum <= distributable, VaultError::BadInput);
        let rest = distributable - sum;
        if let Some(s) = shares.iter_mut().find(|s| s.owner == who) {
            s.amount += rest;
        } else if rest > 0 {
            shares.push(Share { owner: who, amount: rest, claimed: false });
        }
        shares.push(Share { owner: ctx.accounts.config.authority, amount: fee, claimed: false });

        let single = e.organizers.len() == 1;
        let w = &mut ctx.accounts.withdrawal;
        w.event = e.key();
        w.initiator = who;
        w.shares = shares;
        w.approvals = vec![who];
        w.approved = single;
        w.bump = ctx.bumps.withdrawal;
        if single {
            e.settled = true;
        }
        Ok(())
    }

    /// Every other organizer signs the proposal. When all have signed, shares can be claimed.
    pub fn approve_withdrawal(ctx: Context<ApproveWithdrawal>) -> Result<()> {
        let e = &mut ctx.accounts.event;
        let w = &mut ctx.accounts.withdrawal;
        let who = ctx.accounts.signer.key();
        require!(e.organizers.contains(&who), VaultError::NotAllowed);
        require!(!w.approved && !w.approvals.contains(&who), VaultError::AlreadyUsed);
        w.approvals.push(who);
        if w.approvals.len() == e.organizers.len() {
            w.approved = true;
            e.settled = true;
        }
        Ok(())
    }

    /// Each person in the approved split (including the platform fee) claims their own share.
    pub fn claim_share(ctx: Context<ClaimShare>) -> Result<()> {
        let w = &mut ctx.accounts.withdrawal;
        require!(w.approved, VaultError::NotApproved);
        let who = ctx.accounts.claimant.key();
        let share = w
            .shares
            .iter_mut()
            .find(|s| s.owner == who && !s.claimed)
            .ok_or(VaultError::NothingToClaim)?;
        share.claimed = true;
        let amount = share.amount;

        let e = &ctx.accounts.event;
        let id = e.id.to_le_bytes();
        let bump = [e.bump];
        let seeds: &[&[u8]] = &[b"event", e.creator.as_ref(), id.as_ref(), bump.as_ref()];
        let signer = [seeds];
        let cpi = CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.vault.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.claimant_ata.to_account_info(),
                authority: e.to_account_info(),
            },
            &signer,
        );
        token_interface::transfer_checked(cpi, amount, ctx.accounts.mint.decimals)
    }

    /// Organizer submits proof (a link) that the event happened, when check-ins fell short.
    pub fn submit_proof(ctx: Context<SubmitProof>, uri: String) -> Result<()> {
        let e = &mut ctx.accounts.event;
        require!(e.organizers.contains(&ctx.accounts.organizer.key()), VaultError::NotAllowed);
        require!(uri.len() <= 120 && !e.settled && e.proof_status != 2, VaultError::BadInput);
        e.proof_uri = uri;
        e.proof_status = 1;
        Ok(())
    }

    /// Platform reviewer accepts (unlocks payout) or rejects (refunds open) the proof.
    pub fn review_proof(ctx: Context<ReviewProof>, approve: bool) -> Result<()> {
        let e = &mut ctx.accounts.event;
        require!(e.proof_status == 1, VaultError::BadInput);
        e.proof_status = if approve { 2 } else { 3 };
        Ok(())
    }

    /// Organizer cancels before payout. Buyers can then refund.
    pub fn cancel_event(ctx: Context<CancelEvent>) -> Result<()> {
        let e = &mut ctx.accounts.event;
        require!(!e.settled, VaultError::EventClosed);
        e.cancelled = true;
        Ok(())
    }

    /// Buyer takes their money back when the event is cancelled, or failed the check-in rule
    /// and no accepted proof arrived within the grace period.
    pub fn claim_refund(ctx: Context<ClaimRefund>, _index: u32) -> Result<()> {
        let e = &ctx.accounts.event;
        let t = &mut ctx.accounts.ticket;
        let now = Clock::get()?.unix_timestamp;
        require!(e.refundable(now), VaultError::NotRefundable);
        require!(!t.refunded && t.owner == ctx.accounts.owner.key(), VaultError::NotAllowed);
        t.refunded = true;
        if e.price > 0 {
            let id = e.id.to_le_bytes();
            let bump = [e.bump];
            let seeds: &[&[u8]] = &[b"event", e.creator.as_ref(), id.as_ref(), bump.as_ref()];
            let signer = [seeds];
        let cpi = CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.owner_ata.to_account_info(),
                    authority: e.to_account_info(),
                },
                &signer,
            );
            token_interface::transfer_checked(cpi, e.price, ctx.accounts.mint.decimals)?;
        }
        Ok(())
    }
}

// ----------------------------------------------------------------------------- state

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub authority: Pubkey,
    pub fee_bps: u16,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Event {
    pub id: u64,
    pub creator: Pubkey,
    pub mint: Pubkey,
    pub gate: Pubkey,
    pub price: u64,
    pub capacity: u32,
    pub sold: u32,
    pub checked_in: u32,
    pub event_time: i64,
    pub threshold_bps: u16,
    #[max_len(4)]
    pub organizers: Vec<Pubkey>,
    /// 0 none, 1 submitted, 2 approved, 3 rejected
    pub proof_status: u8,
    #[max_len(120)]
    pub proof_uri: String,
    pub cancelled: bool,
    pub settled: bool,
    pub bump: u8,
}

impl Event {
    fn passed(&self) -> bool {
        self.sold > 0 && (self.checked_in as u64) * BPS >= (self.sold as u64) * (self.threshold_bps as u64)
    }
    fn unlocked(&self) -> bool {
        self.passed() || self.proof_status == 2
    }
    fn refundable(&self, now: i64) -> bool {
        !self.settled
            && (self.cancelled
                || (!self.unlocked() && (self.proof_status == 3 || now > self.event_time + GRACE_SECS)))
    }
}

#[account]
#[derive(InitSpace)]
pub struct Ticket {
    pub event: Pubkey,
    pub owner: Pubkey,
    pub index: u32,
    pub checked_in: bool,
    pub refunded: bool,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct Payout {
    pub owner: Pubkey,
    pub amount: u64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, InitSpace)]
pub struct Share {
    pub owner: Pubkey,
    pub amount: u64,
    pub claimed: bool,
}

#[account]
#[derive(InitSpace)]
pub struct Withdrawal {
    pub event: Pubkey,
    pub initiator: Pubkey,
    #[max_len(5)]
    pub shares: Vec<Share>,
    #[max_len(4)]
    pub approvals: Vec<Pubkey>,
    pub approved: bool,
    pub bump: u8,
}

// ------------------------------------------------------------------------- accounts

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(init, payer = authority, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateEvent<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        init, payer = creator, space = 8 + Event::INIT_SPACE,
        seeds = [b"event", creator.key().as_ref(), &id.to_le_bytes()], bump
    )]
    pub event: Account<'info, Event>,
    #[account(
        init, payer = creator, seeds = [b"vault", event.key().as_ref()], bump,
        token::mint = mint, token::authority = event, token::token_program = token_program
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuyTicket<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(address = event.mint)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(mut, seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
    #[account(mut, token::mint = mint, token::authority = buyer, token::token_program = token_program)]
    pub buyer_ata: InterfaceAccount<'info, TokenAccount>,
    #[account(mut, seeds = [b"vault", event.key().as_ref()], bump, token::mint = mint, token::authority = event)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(
        init, payer = buyer, space = 8 + Ticket::INIT_SPACE,
        seeds = [b"ticket", event.key().as_ref(), &event.sold.to_le_bytes()], bump
    )]
    pub ticket: Account<'info, Ticket>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(index: u32)]
pub struct CheckIn<'info> {
    pub scanner: Signer<'info>,
    #[account(mut, seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
    #[account(mut, seeds = [b"ticket", event.key().as_ref(), &index.to_le_bytes()], bump = ticket.bump)]
    pub ticket: Account<'info, Ticket>,
}

#[derive(Accounts)]
pub struct ProposeWithdrawal<'info> {
    #[account(mut)]
    pub initiator: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
    #[account(
        init, payer = initiator, space = 8 + Withdrawal::INIT_SPACE,
        seeds = [b"withdrawal", event.key().as_ref()], bump
    )]
    pub withdrawal: Account<'info, Withdrawal>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ApproveWithdrawal<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
    #[account(mut, seeds = [b"withdrawal", event.key().as_ref()], bump = withdrawal.bump)]
    pub withdrawal: Account<'info, Withdrawal>,
}

#[derive(Accounts)]
pub struct ClaimShare<'info> {
    pub claimant: Signer<'info>,
    #[account(address = event.mint)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
    #[account(mut, seeds = [b"withdrawal", event.key().as_ref()], bump = withdrawal.bump)]
    pub withdrawal: Account<'info, Withdrawal>,
    #[account(mut, seeds = [b"vault", event.key().as_ref()], bump, token::mint = mint, token::authority = event)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::authority = claimant, token::token_program = token_program)]
    pub claimant_ata: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

#[derive(Accounts)]
pub struct SubmitProof<'info> {
    pub organizer: Signer<'info>,
    #[account(mut, seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
}

#[derive(Accounts)]
pub struct ReviewProof<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = authority)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
}

#[derive(Accounts)]
pub struct CancelEvent<'info> {
    #[account(address = event.creator)]
    pub creator: Signer<'info>,
    #[account(mut, seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
}

#[derive(Accounts)]
#[instruction(index: u32)]
pub struct ClaimRefund<'info> {
    pub owner: Signer<'info>,
    #[account(address = event.mint)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(seeds = [b"event", event.creator.as_ref(), &event.id.to_le_bytes()], bump = event.bump)]
    pub event: Account<'info, Event>,
    #[account(mut, seeds = [b"ticket", event.key().as_ref(), &index.to_le_bytes()], bump = ticket.bump)]
    pub ticket: Account<'info, Ticket>,
    #[account(mut, seeds = [b"vault", event.key().as_ref()], bump, token::mint = mint, token::authority = event)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::authority = owner, token::token_program = token_program)]
    pub owner_ata: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

// --------------------------------------------------------------------------- errors

#[error_code]
pub enum VaultError {
    #[msg("Invalid input")]
    BadInput,
    #[msg("This event is closed")]
    EventClosed,
    #[msg("Sold out")]
    SoldOut,
    #[msg("Not allowed")]
    NotAllowed,
    #[msg("Already used or approved")]
    AlreadyUsed,
    #[msg("Not enough tickets checked in yet")]
    StillLocked,
    #[msg("Withdrawal is not fully approved")]
    NotApproved,
    #[msg("Nothing to claim")]
    NothingToClaim,
    #[msg("Refund is not available")]
    NotRefundable,
}

// ------------------------------------------------------------------------------ tests

#[cfg(test)]
mod tests {
    use super::*;

    fn ev(sold: u32, checked_in: u32) -> Event {
        Event {
            id: 1, creator: Pubkey::default(), mint: Pubkey::default(), gate: Pubkey::default(),
            price: 100, capacity: 100, sold, checked_in, event_time: 1_000, threshold_bps: 8_000,
            organizers: vec![], proof_status: 0, proof_uri: String::new(),
            cancelled: false, settled: false, bump: 255,
        }
    }

    #[test]
    fn locked_below_threshold_unlocked_at_80_percent() {
        assert!(!ev(10, 7).unlocked());
        assert!(ev(10, 8).unlocked());
    }

    #[test]
    fn refund_only_after_grace_when_threshold_missed() {
        let e = ev(10, 3);
        assert!(!e.refundable(1_000 + GRACE_SECS)); // still inside the grace window
        assert!(e.refundable(1_000 + GRACE_SECS + 1));
    }

    #[test]
    fn no_refund_when_threshold_met_or_paid_out() {
        assert!(!ev(10, 9).refundable(i64::MAX / 2));
        let mut e = ev(10, 3);
        e.settled = true;
        assert!(!e.refundable(i64::MAX / 2));
    }

    #[test]
    fn approved_proof_unlocks_and_rejected_proof_refunds() {
        let mut e = ev(10, 3);
        e.proof_status = 2;
        assert!(e.unlocked() && !e.refundable(i64::MAX / 2));
        e.proof_status = 3;
        assert!(e.refundable(0));
    }

    #[test]
    fn cancelled_event_is_refundable() {
        let mut e = ev(10, 10);
        e.cancelled = true;
        assert!(e.refundable(0));
    }
}
