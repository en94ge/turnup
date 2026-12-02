# TurnUp web app

Phantom first. Real data in Supabase, real money in the TurnUp program on Solana devnet.

- `index.html` + `js/main.js`: the app (Discover, event pages, tickets, wallet, host, create event).
- `live.html` + `js/live.js`: scanner and payouts console (gate check-ins, payout split, approvals, claims, refunds).
- `js/client.js`, `js/idl.js`: build transactions for the deployed program from its IDL.
- `js/db.js`: Supabase data layer (sign in with Solana, events, likes, comments, tickets, alerts).
- `js/config.js`: Program Id, RPC, USDC mint, Supabase URL and publishable key.
- `setup-check.html`: checks the database and wallet sign-in.

Run: `npx serve app`, open the address, connect Phantom (Devnet). Get devnet SOL and test USDC from the Wallet tab.
