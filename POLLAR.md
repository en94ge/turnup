## How Pollar is integrated (Best Solana app powered by Pollar)

**Product idea.** TurnUp lets small organizers (football, chess, gaming, parties) sell tickets with no printing and no upfront cost.
Ticket money waits in a vault on Solana and is released to the organizer only after 80% of tickets are checked in at the gate.

**User flow.**
1. The user opens TurnUp and connects **Phantom**. There is no separate account or demo wallet.
2. **Pollar** signs the user in with Sign In With Solana. Phantom signs the message.
3. Every transaction (create event, buy ticket, payout, refund) is built by TurnUp and **signed through Pollar's `signSolanaTransaction`**. Pollar routes it to Phantom, and the user approves it there.
4. In the Wallet tab, **Send USDC** uses Pollar's `sendPayment`: Pollar builds the transfer, Phantom signs it, Pollar submits it. Organizers can use it to pay volunteers or co-organizers.

**Code.** `app/js/pollar.js` registers Phantom as a Pollar wallet adapter (`walletAdapters`), handles `login`, `signSolanaTransaction` and `sendPayment`.
`app/js/main.js` calls it on connect, inside the transaction sender, and in the Wallet tab. The testnet key is in `app/js/pollar-config.js`.
