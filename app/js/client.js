/* TurnUp client: builds transactions for the deployed Anchor program straight from its IDL.
   Runs in the browser (needs solanaWeb3) and in Node (needs @solana/web3.js). */
(function (root) {
  const W = root.solanaWeb3 || require("@solana/web3.js");
  const IDL = root.TURNUP_IDL || require("./idl.js");
  const { PublicKey, TransactionInstruction } = W;
  const PROGRAM_ID = new PublicKey(IDL.address);
  const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
  const ATA_PROGRAM = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
  const SYSTEM = new PublicKey("11111111111111111111111111111111");
  const FIELDS = Object.fromEntries(IDL.types.map((t) => [t.name, t.type.fields]));
  const pk = (x) => (x instanceof PublicKey ? x : new PublicKey(x));
  const bytes = (a) => (root.Buffer ? root.Buffer.from(a) : Uint8Array.from(a));
  const le = (n, size) => {
    let x = BigInt(n); if (x < 0n) x += 1n << BigInt(8 * size);
    const o = []; for (let i = 0; i < size; i++) { o.push(Number(x & 255n)); x >>= 8n; } return o;
  };

  // ---- Borsh-style encoding / decoding, driven by the IDL types ----
  function enc(t, v, o) {
    if (t === "u8") o.push(v & 255);
    else if (t === "u16") o.push(...le(v, 2));
    else if (t === "u32") o.push(...le(v, 4));
    else if (t === "u64" || t === "i64") o.push(...le(v, 8));
    else if (t === "bool") o.push(v ? 1 : 0);
    else if (t === "pubkey") o.push(...pk(v).toBytes());
    else if (t === "string") { const b = new TextEncoder().encode(v); o.push(...le(b.length, 4), ...b); }
    else if (t.vec) { o.push(...le(v.length, 4)); v.forEach((x) => enc(t.vec, x, o)); }
    else if (t.defined) encStruct(t.defined.name, v, o);
    else throw new Error("Unsupported type " + JSON.stringify(t));
  }
  function encStruct(name, obj, o = []) { FIELDS[name].forEach((f) => enc(f.type, obj[f.name], o)); return o; }
  function dec(t, b, p) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), s = p.o;
    const take = (n) => { p.o += n; };
    if (t === "u8") { take(1); return dv.getUint8(s); }
    if (t === "u16") { take(2); return dv.getUint16(s, true); }
    if (t === "u32") { take(4); return dv.getUint32(s, true); }
    if (t === "u64") { take(8); return Number(dv.getBigUint64(s, true)); }
    if (t === "i64") { take(8); return Number(dv.getBigInt64(s, true)); }
    if (t === "bool") { take(1); return dv.getUint8(s) !== 0; }
    if (t === "pubkey") { take(32); return new PublicKey(b.slice(s, s + 32)); }
    if (t === "string") { const n = dec("u32", b, p); const r = new TextDecoder().decode(b.slice(p.o, p.o + n)); take(n); return r; }
    if (t.vec) { const n = dec("u32", b, p), r = []; for (let i = 0; i < n; i++) r.push(dec(t.vec, b, p)); return r; }
    if (t.defined) return decStruct(t.defined.name, b, p);
    throw new Error("Unsupported type " + JSON.stringify(t));
  }
  function decStruct(name, b, p = { o: 0 }) { const r = {}; FIELDS[name].forEach((f) => (r[f.name] = dec(f.type, b, p))); return r; }
  async function fetchAcc(conn, addr, name) {
    const info = await conn.getAccountInfo(pk(addr));
    return info ? decStruct(name, new Uint8Array(info.data), { o: 8 }) : null; // 8 = Anchor discriminator
  }

  // ---- addresses ----
  const u = (n, size) => Uint8Array.from(le(n, size));
  const seed = (s) => new TextEncoder().encode(s);
  const find = (seeds, prog = PROGRAM_ID) => PublicKey.findProgramAddressSync(seeds, prog)[0];
  const pdaConfig = () => find([seed("config")]);
  const pdaEvent = (creator, id) => find([seed("event"), pk(creator).toBytes(), u(id, 8)]);
  const pdaVault = (event) => find([seed("vault"), pk(event).toBytes()]);
  const pdaTicket = (event, i) => find([seed("ticket"), pk(event).toBytes(), u(i, 4)]);
  const pdaWithdrawal = (event) => find([seed("withdrawal"), pk(event).toBytes()]);
  const ata = (owner, mint) => find([pk(owner).toBytes(), TOKEN_PROGRAM.toBytes(), pk(mint).toBytes()], ATA_PROGRAM);

  // ---- instructions ----
  function ix(name, args, accts) {
    const d = IDL.instructions.find((i) => i.name === name), data = [...d.discriminator];
    d.args.forEach((a) => enc(a.type, args[a.name], data));
    const keys = d.accounts.map((a) => ({
      pubkey: a.address ? new PublicKey(a.address) : pk(accts[a.name]),
      isSigner: !!a.signer, isWritable: !!a.writable,
    }));
    return new TransactionInstruction({ programId: PROGRAM_ID, keys, data: bytes(data) });
  }
  const createAta = (payer, owner, mint) => new TransactionInstruction({
    programId: ATA_PROGRAM, data: bytes([1]), // 1 = create if missing
    keys: [
      { pubkey: pk(payer), isSigner: true, isWritable: true }, { pubkey: ata(owner, mint), isSigner: false, isWritable: true },
      { pubkey: pk(owner), isSigner: false, isWritable: false }, { pubkey: pk(mint), isSigner: false, isWritable: false },
      { pubkey: SYSTEM, isSigner: false, isWritable: false }, { pubkey: TOKEN_PROGRAM, isSigner: false, isWritable: false },
    ],
  });
  const B = {
    initConfig: (authority, feeBps) => [ix("initialize_config", { fee_bps: feeBps }, { authority, config: pdaConfig() })],
    createEvent: (o) => {
      const event = pdaEvent(o.creator, o.id);
      return [ix("create_event", { id: o.id, price: o.price, capacity: o.capacity, event_time: o.eventTime, threshold_bps: o.thresholdBps, gate: o.gate, organizers: o.organizers },
        { creator: o.creator, mint: o.mint, event, vault: pdaVault(event), token_program: TOKEN_PROGRAM })];
    },
    buyTicket: (buyer, mint, event, index) => [createAta(buyer, buyer, mint),
      ix("buy_ticket", {}, { buyer, mint, event, buyer_ata: ata(buyer, mint), vault: pdaVault(event), ticket: pdaTicket(event, index), token_program: TOKEN_PROGRAM })],
    checkIn: (scanner, event, index) => [ix("check_in", { _index: index }, { scanner, event, ticket: pdaTicket(event, index) })],
    propose: (initiator, event, recipients) => [ix("propose_withdrawal", { recipients }, { initiator, config: pdaConfig(), event, withdrawal: pdaWithdrawal(event) })],
    approve: (signer, event) => [ix("approve_withdrawal", {}, { signer, event, withdrawal: pdaWithdrawal(event) })],
    claimShare: (claimant, mint, event) => [createAta(claimant, claimant, mint),
      ix("claim_share", {}, { claimant, mint, event, withdrawal: pdaWithdrawal(event), vault: pdaVault(event), claimant_ata: ata(claimant, mint), token_program: TOKEN_PROGRAM })],
    cancel: (creator, event) => [ix("cancel_event", {}, { creator, event })],
    refund: (owner, mint, event, index) => [createAta(owner, owner, mint),
      ix("claim_refund", { _index: index }, { owner, mint, event, ticket: pdaTicket(event, index), vault: pdaVault(event), owner_ata: ata(owner, mint), token_program: TOKEN_PROGRAM })],
    submitProof: (organizer, event, uri) => [ix("submit_proof", { uri }, { organizer, event })],
    reviewProof: (authority, event, approve) => [ix("review_proof", { approve }, { authority, config: pdaConfig(), event })],
  };

  const api = { PROGRAM_ID, IDL, B, ix, enc, encStruct, decStruct, fetchAcc, pdaConfig, pdaEvent, pdaVault, pdaTicket, pdaWithdrawal, ata };
  root.TurnUp = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
