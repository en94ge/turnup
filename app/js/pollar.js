/* TurnUp x Pollar.
   - Sign-in: Pollar runs Sign In With Solana, and Phantom signs the message.
   - Every transaction: TurnUp builds it, Pollar routes the signing request to the connected wallet, Phantom shows it for approval.
   - Payments: "Send USDC" uses Pollar's sendPayment (Pollar builds, Phantom signs, Pollar submits). */
window.Pollar = (function () {
  const W = window.solanaWeb3, CFG = window.TURNUP, VERSION = "0.12.0";
  const phantom = () => (window.phantom && window.phantom.solana) || window.solana;
  const b64 = (u8) => { let s = ""; u8.forEach((b) => (s += String.fromCharCode(b))); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  // Phantom as a Pollar wallet adapter (Solana, signs for itself).
  const adapter = {
    type: "phantom-solana", meta: { label: "Phantom" }, custody: "external", chain: "SOLANA",
    async isAvailable() { return !!phantom(); },
    async connect() { const r = await phantom().connect(); return { address: r.publicKey.toBase58() }; },
    async disconnect() { try { await phantom().disconnect(); } catch (e) {} },
    async getPublicKey() { const p = phantom(); return p && p.publicKey ? p.publicKey.toBase58() : null; },
    async signIn(input) {
      const r = await phantom().signIn(input), pub = r.address && r.address.toBytes ? r.address : new W.PublicKey(r.address);
      return { account: { address: pub.toBase58(), publicKey: pub.toBytes() }, signedMessage: r.signedMessage, signature: r.signature, signatureType: "ed25519" };
    },
    async signMessage(message) { const r = await phantom().signMessage(message, "utf8"); return { signature: r.signature, signedMessage: message }; },
    async signSolanaTransaction(bytes) {
      let tx; try { tx = W.VersionedTransaction.deserialize(bytes); } catch (e) { tx = W.Transaction.from(bytes); }
      return (await phantom().signTransaction(tx)).serialize(); // Phantom shows the approval screen
    },
  };

  let client = null;
  const authed = () => !!client && client.getAuthState().step === "authenticated";
  async function init() {
    if (client) return client;
    if (!CFG.POLLAR_KEY) throw new Error("Pollar key missing");
    const mod = await import("https://esm.sh/@pollar/core@" + VERSION);
    client = new mod.PollarClient({ apiKey: CFG.POLLAR_KEY, stellarNetwork: "testnet", walletAdapters: [adapter] });
    await client.ready();
    return client;
  }
  async function login() {
    const c = await init(); if (authed()) return true;
    return new Promise((resolve, reject) => {
      let off = null, t = null;
      const done = (fn, v) => { clearTimeout(t); if (off) off(); fn(v); };
      t = setTimeout(() => done(reject, new Error("Pollar sign-in timed out")), 120000);
      off = c.onAuthStateChange((s) => {
        if (s.step === "authenticated") done(resolve, true);
        else if (s.step === "error" || s.step === "wallet_not_installed") done(reject, new Error(s.message || "Pollar sign-in failed"));
      });
      c.login({ provider: adapter.type });
    });
  }
  // Ask Pollar to get a transaction signed by the connected wallet. Returns the signed bytes.
  async function signTx(tx) {
    const raw = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
    return unb64(await client.signSolanaTransaction(b64(raw)));
  }
  async function send(destination, amount) {
    const r = await client.sendPayment({ chain: "SOLANA", destination, amount: String(amount), mint: CFG.MINT });
    if (r && r.status === "error") throw new Error(r.message || "Pollar could not send the payment");
    return r;
  }
  return { init, login, signTx, send, ready: authed, adapter };
})();
