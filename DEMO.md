# TurnUp: demo video script and submission plan

## Before you record
- Two Phantom accounts on Devnet, both with about 0.2 SOL and 5 test USDC: **Organizer** and **Buyer**. In Phantom use Add Account for the second one.
- To switch person: in the app go to Wallet, Disconnect, switch the account in Phantom, then Connect Phantom again.
- Open the live Vercel link (not localhost). Use a phone for the staff scanner if you can, otherwise type ticket numbers.
- Close other tabs. Zoom the browser to 110%. Record with Windows Game Bar (Win+G) or OBS. Speak slowly.

## Main video (under 3 minutes)
| Time | On screen | Say |
|---|---|---|
| 0:00 | Landing screen | "Small organizers can't afford flyers, and guests don't trust events. TurnUp holds ticket money in a Solana vault until people actually show up." |
| 0:15 | Connect Phantom, approve both sign-ins | "One wallet, no account. Pollar signs me in and Phantom approves everything." |
| 0:30 | Host, verify, live face check | "Hosts prove they're a real person with a live face check." |
| 0:50 | Create event: price 1 USDC, 3 tickets, approve | "The event and its vault are created on Solana." |
| 1:05 | Switch to Buyer, open event, buy ticket, show QR in Tickets | "The buyer's money goes into the vault, not to me." |
| 1:25 | Staff link on phone: scan or enter ticket numbers | "Volunteers need no wallet. Each ticket works once. A second scan is rejected." |
| 1:50 | Manage screen: progress passes 80%, payout unlocks, withdraw, claim; open the transaction on Solana Explorer | "Only after 80% check in does the organizer get paid. Here is the transaction on-chain." |
| 2:15 | Wallet tab: Send USDC with Pollar | "Pollar also powers sending USDC, for example paying a volunteer." |
| 2:30 | Show a cancelled event and refund (prepare one before) | "If the event doesn't happen, buyers claim refunds." |
| 2:45 | Repo and program address | "Rust Anchor program, Supabase for data, Pollar for sign-in and payments. Thank you." |

## Pollar video (2 minutes max)
Connect and Pollar sign-in (0:00), a ticket purchase signed through Pollar to Phantom (0:30), Send USDC with Pollar in the Wallet tab (1:00), the `pollar.js` file and README section (1:30).

## Plan
- **Day 1:** deploy to Vercel, add the domain in Pollar, test the whole flow on the live link with both wallets, fix anything that breaks, pre-create the cancelled event for the refund shot, rehearse the video twice.
- **Day 2 morning:** record the main video and the Pollar video. Update the README (LIVE_DEMO_URL, VIDEO_URL, EXPLORER_LINKS), push.
- **Day 2:** submit at least 3 hours before the deadline.

## Submission checklist
- [ ] Project name and short description
- [ ] Public GitHub repo with README and setup steps
- [ ] Program address (devnet) in the README
- [ ] Live demo link works in a fresh browser
- [ ] Demo video under 3 minutes (Pollar video under 2 minutes)
- [ ] Pollar: README explains the product, the flow and how Pollar is integrated
- [ ] Supabase track entered if the form asks
- [ ] No secret keys in the repo (only the publishable Supabase and Pollar keys)
