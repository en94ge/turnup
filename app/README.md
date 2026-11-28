# TurnUp web app

- `index.html`: the full product experience in demo mode (simulated payments), mobile first.
- `live.html`: the **live console**. Every button sends a real transaction to the TurnUp program on Solana devnet through the Phantom wallet.
- `js/idl.js`, `js/client.js`: the client. It builds every instruction from the program's IDL (no framework needed).
- `js/config.js`: Program Id, RPC and the USDC mint (Circle devnet USDC).

## Try the live console
1. Install Phantom, switch it to **Devnet**, fund it with devnet SOL.
2. Get free test USDC at https://faucet.circle.com (Solana Devnet).
3. Open `live.html`, connect, create an event, buy a ticket, check it in with the gate scanner, then withdraw and claim.
4. Cancel an event to see buyers claim refunds. Add co-organizer wallet addresses to make everyone sign a payout.

Staff link: "Copy staff link" gives volunteers a link that only opens the gate scanner for that event.
