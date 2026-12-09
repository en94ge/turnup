global.window = global; // lets the browser config file load in Node
// One-time platform setup: creates the Config account (platform fee 0.5%, you are the admin).
// Run from the project root:  node scripts/init-config.js
const fs = require("fs"), os = require("os");
const W = require("@solana/web3.js");
const T = require("../app/js/client.js");
require("../app/js/config.js"); const CFG = global.TURNUP;
const kp = W.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(os.homedir() + "/.config/solana/id.json"))));
const conn = new W.Connection(CFG.RPC, "confirmed");
(async () => {
  console.log("Admin wallet:", kp.publicKey.toBase58());
  console.log("USDC mint exists on devnet:", !!(await conn.getAccountInfo(new W.PublicKey(CFG.MINT))));
  if (await conn.getAccountInfo(T.pdaConfig())) return console.log("Config already exists:", T.pdaConfig().toBase58());
  const sig = await W.sendAndConfirmTransaction(conn, new W.Transaction().add(...T.B.initConfig(kp.publicKey, 50)), [kp]);
  console.log("Platform initialized. https://explorer.solana.com/tx/" + sig + "?cluster=devnet");
})().catch((e) => console.error("FAILED:", e.message, e.logs || ""));
