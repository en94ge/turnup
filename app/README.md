# TurnUp

Host it. Fill it. Get paid when they turn up.
An events and ticketing platform for small organizers (football, chess, gaming, parties) on Solana devnet.

## How it works
1. A host verifies they are a real person (live face check), then publishes an event. Paid or free.
2. Guests buy tickets. For paid events the money waits in a vault (a program-owned token account on Solana).
3. Volunteers open the staff link and scan tickets at the gate. Each ticket works once.
4. The host is paid only when 80% of tickets are checked in. Otherwise they have 5 days to submit proof, or buyers claim refunds.
5. With co-organizers, the lead sets everyone's share and every organizer must sign. A 0.5% platform fee applies.

## Run it
Open this folder in VS Code, install the **Live Server** extension, right-click `index.html`, **Open with Live Server**.
Or: `npx serve .`  Deploy: drag the folder onto https://app.netlify.com/drop (https is needed for the camera).

## Status
- Interface and all flows work in **demo mode** (simulated payments in the browser).
- The Anchor program (`turnup`, Rust) implements the vault, check-in, 80% rule, refunds and all-organizer approval. It is built and tested separately.
- Next: deploy the program to devnet, paste its Program Id into `js/config.js`, connect the app to it, then add Pollar login and Supabase.

Program Id (devnet): _paste here after deploy_

## Demo script (2 minutes)
1. Sign up. A wallet is created. Get test USDC.
2. Open an event from the feed, see the map, buy a ticket.
3. Host tab: verify, create an event with multiple organizers.
4. Manage: simulate sales, open the gate scanner, scan tickets. Payout is locked until 80%.
5. Set Ada and Tunde's shares, request the withdrawal, sign as both. Funds are released.
6. Show the failure path: fast-forward 5 days on an event under 80% and claim a refund.
