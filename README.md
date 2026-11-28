# TurnUp
Host it. Fill it. Get paid when they turn up.

TurnUp is an events platform for small organizers (football, chess, gaming, parties) built on Solana. A ticket doubles as a registration. Ticket money sits in an on-chain vault and is released to the organizer only after 80% of tickets are checked in at the gate.

## Program (devnet)
- Program Id: `8erFN5YzEY5fWwU3RuTwnUGE122bNYUHxEYwbawCP8ZT`
- Rust / Anchor 1.2 program in `programs/turnup`

## What the program does
- `create_event`, `buy_ticket`: guests pay into a vault owned by the program (free events supported)
- `check_in`: only the gate key or an organizer can scan, and each ticket works once
- `propose_withdrawal`, `approve_withdrawal`, `claim_share`: payout unlocks at 80% check-in. With several organizers, everyone must approve and sees their share. 0.5% platform fee
- `submit_proof`, `review_proof`, `cancel_event`, `claim_refund`: if the check-in rule is missed and no proof arrives within 5 days, buyers claim refunds

## Web app (`app/`)
Mobile-first app: feed, event pages with map, live face check for hosts, gate scanner with staff link, organizer payouts. It runs in demo mode while being connected to devnet.

## Run it
- Program: `anchor build`, then `anchor deploy --provider.cluster devnet` (needs Rust, Solana CLI, Anchor 1.2)
- App: open `app/index.html` with VS Code Live Server, or run `npx serve app`

## Demo
- Live demo: PASTE_LINK
- Video: PASTE_LINK

License: MIT
