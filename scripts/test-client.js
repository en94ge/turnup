// Offline checks of the client against the IDL. Run: node scripts/test-client.js
const assert = require("assert"), W = require("@solana/web3.js"), T = require("../app/js/client.js");
const k = () => W.Keypair.generate().publicKey;
const mint = k(), me = k(), gate = k();
const evPda = T.pdaEvent(me, 123);
const disc = (n) => T.IDL.instructions.find((i) => i.name === n).discriminator;
const chk = (ixn, name, nkeys) => { assert.deepStrictEqual([...ixn.data.slice(0, 8)], disc(name), name + " discriminator"); assert.strictEqual(ixn.keys.length, nkeys, name + " accounts"); };

const ce = T.B.createEvent({ creator: me, mint, id: 123, price: 3_000_000, capacity: 50, eventTime: 1800000000, thresholdBps: 8000, gate, organizers: [me, k()] })[0];
chk(ce, "create_event", 6); assert.strictEqual(ce.data.length, 8 + 8 + 8 + 4 + 8 + 2 + 32 + 4 + 64, "create_event data size");
const buy = T.B.buyTicket(me, mint, evPda, 0); chk(buy[1], "buy_ticket", 8);
chk(T.B.checkIn(gate, evPda, 4)[0], "check_in", 3);
const pr = T.B.propose(me, evPda, [{ owner: k(), amount: 5_000_000n }])[0]; chk(pr, "propose_withdrawal", 5); assert.strictEqual(pr.data.length, 8 + 4 + 40);
chk(T.B.approve(me, evPda)[0], "approve_withdrawal", 3);
chk(T.B.claimShare(me, mint, evPda)[1], "claim_share", 7);
chk(T.B.cancel(me, evPda)[0], "cancel_event", 2);
chk(T.B.refund(me, mint, evPda, 2)[1], "claim_refund", 7);
chk(T.B.submitProof(me, evPda, "https://proof.example/1")[0], "submit_proof", 2);
chk(T.B.reviewProof(me, evPda, true)[0], "review_proof", 3);
chk(T.B.initConfig(me, 50)[0], "initialize_config", 3);

// signer / writable flags come from the IDL
const bt = buy[1].keys; assert(bt[0].isSigner && bt[0].isWritable && !bt[1].isWritable);

// round trip: Event struct
const ev = { id: 123, creator: me, mint, gate, price: 3_000_000, capacity: 50, sold: 7, checked_in: 5, event_time: 1800000000, threshold_bps: 8000, organizers: [me, k()], proof_status: 0, proof_uri: "", cancelled: false, settled: false, bump: 254 };
const back = T.decStruct("Event", new Uint8Array(T.encStruct("Event", ev)));
assert.strictEqual(back.sold, 7); assert.strictEqual(back.price, 3_000_000); assert.strictEqual(back.organizers.length, 2); assert(back.creator.equals(me));

// addresses are stable and distinct
assert(T.pdaVault(evPda).equals(T.pdaVault(evPda))); assert(!T.pdaTicket(evPda, 0).equals(T.pdaTicket(evPda, 1)));

// a full transaction serializes with and without a global Buffer (browser case)
const sign = () => { const t = new W.Transaction().add(...buy); t.recentBlockhash = k().toBase58(); t.feePayer = me; return t.serialize({ requireAllSignatures: false, verifySignatures: false }).length; };
const a = sign(); const B0 = globalThis.Buffer; delete globalThis.Buffer;
const bb = T.B.buyTicket(me, mint, evPda, 0); const t2 = new W.Transaction().add(...bb); t2.recentBlockhash = k().toBase58(); t2.feePayer = me;
const n2 = t2.serialize({ requireAllSignatures: false, verifySignatures: false }).length; globalThis.Buffer = B0;
assert.strictEqual(a, n2); console.log("All client checks passed. Program:", T.PROGRAM_ID.toBase58());
