# TurnUp

**Host it. Fill it. Get paid when they turn up.**

TurnUp is an events platform for small organizers (football tournaments, chess nights, gaming, parties) who cannot afford flyers, banners or paper tickets.
A ticket is also a registration. **Ticket money sits in a vault on Solana and is released to the organizer only after 80% of tickets are checked in at the gate.** If the event does not happen, buyers claim refunds.

- Live demo: LIVE_DEMO_URL
- Demo video: VIDEO_URL
- Program (Solana devnet): [`8erFN5YzEY5fWwU3RuTwnUGE122bNYUHxEYwbawCP8ZT`](https://explorer.solana.com/address/8erFN5YzEY5fWwU3RuTwnUGE122bNYUHxEYwbawCP8ZT?cluster=devnet)
- Example transactions: EXPLORER_LINKS

## The problem
Fake and abandoned events take people's money and disappear, so guests do not trust small organizers. Small organizers cannot afford to advertise or print tickets, so their events stay empty.

## How it works
1. **Connect Phantom.** No separate account. Pollar signs the user in with Solana, and Phantom approves every payment.
2. **Hosts verify** with a name, a phone number and a live face check (blink, turn, smile) before they can publish.
3. **Publish an event** (paid or free, optional co-organizers). The event, its vault and its gate key are created on Solana.
4. **Guests buy tickets** with USDC. The money goes into the vault, not to the organizer. Each ticket has a QR code.
5. **Volunteers scan at the gate** with a staff link. No wallet is needed. Each ticket works once, and the check-in is recorded on-chain.
6. **At 80% check-in the payout unlocks.** The lead organizer sets everyone's share (0.5% platform fee), every co-organizer sees their amount and must approve, then each claims their share.
7. **If the event fails,** buyers claim refunds: the organizer can cancel, or if the check-in rule is missed and no accepted proof arrives within 5 days of the event.

## Architecture
```mermaid
flowchart LR
  U[User with Phantom] -->|sign in, approve| P[Pollar]
  U --> A[TurnUp web app]
  A -->|events, likes, comments, alerts| S[(Supabase)]
  A -->|transactions| V[TurnUp program on Solana devnet]
  V --- T[(USDC vault)]
```
- `programs/turnup`: Rust / Anchor 1.2 program (the escrow rules).
- `app/js/client.js` + `app/js/idl.js`: our own client. It builds every instruction from the program's IDL (PDAs, Borsh encoding and decoding, token accounts) on top of `@solana/web3.js`.
- `app/js/main.js`: the app. `app/js/db.js`: Supabase. `app/js/pollar.js`: Pollar. `app/js/face.js`: live face check.
- `app/live.html`: a raw devnet console for the program.
- `supabase/schema.sql`: tables, row level security, realtime and the staff check-in function.

### Program instructions
| Instruction | What it does |
|---|---|
| `initialize_config` | Sets the platform fee and admin |
| `create_event` | Creates the event and its USDC vault (PDA) |
| `buy_ticket` | Moves the price into the vault and mints a ticket record |
| `check_in` | Gate key or an organizer scans a ticket. One use only |
| `propose_withdrawal` | Needs 80% check-in (or accepted proof). Sets each organizer's share and the fee |
| `approve_withdrawal` | Every organizer must approve |
| `claim_share` | Each person claims their own share from the vault |
| `submit_proof`, `review_proof` | Organizer proof of the event, platform review |
| `cancel_event`, `claim_refund` | Cancel before payout, buyers get their money back |

## Hackathon tracks
- **Best App Overall on Solana:** original Rust program on devnet (address above), public repo, demo video, live demo.
- **Pollar:** Pollar signs the user in (Sign In With Solana through a Phantom wallet adapter), every transaction is signed through `signSolanaTransaction`, and "Send USDC" uses `sendPayment`. See below.
- **Supabase:** profiles (private), events, likes, comments, ticket copies and co-organizer alerts, with row level security keyed to the wallet through Supabase's Sign in with Solana, plus realtime and storage for banners.

### How Pollar is integrated
`app/js/pollar.js` registers Phantom as a Pollar wallet adapter (`walletAdapters`). Pollar runs the sign-in, signs our program transactions by routing them to Phantom (Pollar adds no extra prompt), and sends USDC payments in the Wallet tab. If Pollar sign-in fails, the app continues with Phantom alone.

## Run it
Requires Phantom set to Devnet, devnet SOL (faucet.solana.com) and test USDC (faucet.circle.com).
```bash
npx serve app          # then open http://localhost:3000
```
Fill `app/js/config.js` (Supabase URL and publishable key) and `app/js/pollar-config.js` (Pollar `pub_testnet_` key). Create the database with `supabase/schema.sql`.

Program:
```bash
cargo test -p turnup               # rules tests
anchor build && anchor deploy --provider.cluster devnet
node scripts/test-client.js        # client checks against the IDL
node scripts/init-config.js        # one-time platform setup
```

## Honest notes
- Devnet only, with test USDC. No real money.
- The face check proves a live person is present. It does not match an ID. A KYC provider would be the next step.
- Proof review (`review_proof`) is a platform-admin instruction. It has no screen yet.
- Live QR scanning needs Chrome on Android. On a laptop, volunteers type the ticket number.
- The staff link carries the scanner's key, so it should only be shared with volunteers.

## Roadmap
Mainnet with licensed Naira on and off ramps, a proof review screen, ticket resale limits, organizer pages and a mobile app.

License: MIT
