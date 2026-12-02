/* TurnUp live console: every button here sends a real transaction to the deployed program on devnet. */
const C = window.TurnUp, W = solanaWeb3, CFG = window.TURNUP, MINT = CFG.MINT;
const conn = new W.Connection(CFG.RPC, "confirmed");
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const short = (s) => s.slice(0, 4) + "…" + s.slice(-4);
const link = (kind, id, text) => `<a href="https://explorer.solana.com/${kind}/${id}?cluster=devnet" target="_blank" rel="noopener" style="color:var(--ac)">${text || short(id)}</a>`;
const LS = "turnup_live", load = () => JSON.parse(localStorage.getItem(LS) || "[]"), save = (a) => localStorage.setItem(LS, JSON.stringify(a));
const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));
const getPhantom = () => (window.phantom && window.phantom.solana) || window.solana;
let me = null, staff = null; // staff = { pda, gate } when opened from a staff link

function say(html, bad) { $("msg").innerHTML = `<p class="${bad ? "er" : "ok"}" style="font-weight:600">${html}</p>`; }
async function run(fn) {
  try { await fn(); } catch (e) { say(esc(((e && e.message) || e) + (e && e.logs ? " " + e.logs.slice(-2).join(" ") : "")).slice(0, 300), 1); }
  await refresh();
}
// Send one transaction: signed by Phantom (wallet) or by a local key (gate scanner).
async function send(ixs, kp) {
  const t = new W.Transaction().add(...ixs);
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
  t.recentBlockhash = blockhash; t.feePayer = kp ? kp.publicKey : me;
  let raw;
  if (kp) { t.sign(kp); raw = t.serialize(); } else raw = (await getPhantom().signTransaction(t)).serialize();
  const sig = await conn.sendRawTransaction(raw);
  await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  say("Confirmed on devnet: " + link("tx", sig));
  return sig;
}

async function doConnect() {
  const p = getPhantom();
  if (!p) return say("Install the Phantom wallet extension, switch it to Devnet, then reload.", 1);
  me = (await p.connect()).publicKey; await refresh();
}
async function wallet() {
  if (!me) return `<button class=btn onclick="connect()">Connect Phantom</button><p class=mu>Use a wallet set to Devnet. You need devnet SOL for fees and test USDC from faucet.circle.com.</p>`;
  const sol = (await conn.getBalance(me)) / 1e9; let usdc = 0;
  try { usdc = (await conn.getTokenAccountBalance(C.ata(me, MINT))).value.uiAmount || 0; } catch (e) {}
  return `<p class=mu>Connected wallet</p><b>${link("address", me.toBase58())}</b><p>${sol.toFixed(3)} SOL · ${usdc} USDC</p>`;
}

// ---- actions ----
async function doCreate() {
  const price = Math.round(parseFloat($("price").value || 0) * 1e6), cap = parseInt($("cap").value, 10), id = Date.now();
  if (!(price >= 0) || !(cap > 0)) throw new Error("Enter a price and a ticket count");
  const gate = W.Keypair.generate();
  const orgs = [me.toBase58(), ...$("orgs").value.split(/[\s,]+/).filter(Boolean)].slice(0, 4);
  const when = $("when").value ? Math.floor(new Date($("when").value).getTime() / 1000) : Math.floor(Date.now() / 1000) + 3600;
  const ixs = C.B.createEvent({ creator: me, mint: MINT, id, price, capacity: cap, eventTime: when, thresholdBps: 8000, gate: gate.publicKey, organizers: orgs });
  ixs.push(W.SystemProgram.transfer({ fromPubkey: me, toPubkey: gate.publicKey, lamports: 5_000_000 })); // fees for the gate scanner
  await send(ixs);
  save([...load(), { pda: C.pdaEvent(me, id).toBase58(), title: $("title").value || "Event", gate: hex(gate.secretKey) }]);
}
window.create = () => run(doCreate);
window.connect = () => run(doConnect);
window.addEvent = () => run(async () => { const p = $("addr").value.trim(); if (p) { new W.PublicKey(p); if (!load().some((e) => e.pda === p)) save([...load(), { pda: p, title: "Event " + short(p) }]); } });
window.staffLink = (pda) => { const e = load().find((x) => x.pda === pda); const url = location.href.split("#")[0] + "#gate=" + pda + "." + e.gate; try { navigator.clipboard.writeText(url); } catch (x) {} say("Staff link copied. Volunteers open it to scan tickets."); };

async function tickets(P, e) { // every ticket of this event (sold counts are small)
  const out = []; for (let i = 0; i < e.sold; i++) { const t = await C.fetchAcc(conn, C.pdaTicket(P, i), "Ticket"); if (t) out.push({ i, ...t }); } return out;
}
window.act = (kind, pda) => run(async () => {
  const P = new W.PublicKey(pda), e = await C.fetchAcc(conn, P, "Event"), saved = load().find((x) => x.pda === pda) || (staff && staff.pda === pda ? staff : null);
  if (kind !== "next" && kind !== "one" && !me) throw new Error("Connect Phantom first");
  if (kind === "buy") await send(C.B.buyTicket(me, MINT, P, e.sold));
  else if (kind === "cancel") await send(C.B.cancel(me, P));
  else if (kind === "next" || kind === "one") {
    const gate = W.Keypair.fromSecretKey(unhex(saved.gate)), list = await tickets(P, e);
    const want = kind === "one" ? parseInt($("tno").value, 10) : (list.find((t) => !t.checked_in && !t.refunded) || {}).i;
    if (want === undefined || isNaN(want)) throw new Error("No unchecked tickets left");
    await send(C.B.checkIn(gate.publicKey, P, want), gate);
  } else if (kind === "refund") {
    const mine = (await tickets(P, e)).filter((t) => t.owner.equals(me) && !t.refunded);
    if (!mine.length) throw new Error("You have no refundable ticket for this event");
    await send(C.B.refund(me, MINT, P, mine[0].i));
  } else if (kind === "propose") {
    const recipients = e.organizers.filter((o) => !o.equals(me)).map((o) => ({ owner: o, amount: Math.round(parseFloat($("sp_" + o.toBase58()).value || 0) * 1e6) }));
    await send(C.B.propose(me, P, recipients));
  } else if (kind === "approve") await send(C.B.approve(me, P));
  else if (kind === "claim") await send(C.B.claimShare(me, MINT, P));
});

// ---- screens ----
function card(ev, e, w) {
  if (!e) return `<div class=pn><b>${esc(ev.title)}</b><p class=er>Not found on devnet yet.</p></div>`;
  const price = e.price / 1e6, pc = e.sold ? Math.round((e.checked_in * 100) / e.sold) : 0, id = ev.pda;
  const orgs = e.organizers.map((o) => o.toBase58()), meS = me && me.toBase58(), isOrg = meS && orgs.includes(meS), isCreator = meS && e.creator.toBase58() === meS;
  const status = e.settled ? "Paid out" : e.cancelled ? "Cancelled, refunds open" : pc >= 80 ? "Unlocked" : "Locked";
  let h = `<div class=pn><h3>${esc(ev.title)}</h3><p class=mu>${link("address", id, "event account")} · ${e.sold}/${e.capacity} sold · ${e.checked_in} checked in · $${price} · <b>${status}</b></p><div class=bar><i style="width:${Math.min(100, pc)}%"></i><u></u></div><p class=mu>${pc}% checked in (payout unlocks at 80%)</p>`;
  if (!staff) h += `<button class=btn onclick="act('buy','${id}')" ${e.cancelled || e.settled || e.sold >= e.capacity ? "disabled" : ""}>Buy ticket ($${price})</button>`;
  if (ev.gate) {
    h += `<div class=g2><button class="btn s" onclick="act('next','${id}')">Check in next ticket</button>${staff ? "" : `<button class="btn s" onclick="staffLink('${id}')">Copy staff link</button>`}</div>`;
    h += `<div class=rw><input class=in style="margin:0" id=tno type=number placeholder="Ticket number (0, 1, 2…)"><button class="btn s sm" onclick="act('one','${id}')">Check in</button></div>`;
  }
  if (!staff) {
    if (isCreator && !e.settled && !e.cancelled) h += `<button class="btn s" onclick="act('cancel','${id}')">Cancel event (opens refunds)</button>`;
    if (e.cancelled) h += `<button class="btn s" onclick="act('refund','${id}')">Claim my refund</button>`;
    if (isOrg && !e.settled && !e.cancelled && pc >= 80 && !w) {
      h += `<h3 style="margin-top:12px">Payout split</h3><p class=mu>Platform fee is 0.5%. You keep what is not assigned.</p>`;
      orgs.filter((o) => o !== meS).forEach((o) => (h += `<label class=lb>${short(o)} gets (USDC)<input class=in id="sp_${o}" type=number placeholder=0></label>`));
      h += `<button class=btn onclick="act('propose','${id}')">${orgs.length > 1 ? "Propose withdrawal" : "Withdraw"}</button>`;
    }
    if (w) {
      h += `<h3 style="margin-top:12px">Withdrawal</h3>` + w.shares.map((s) => `<div class=rw><span>${short(s.owner.toBase58())}</span><span>$${s.amount / 1e6}${s.claimed ? " · claimed" : ""}</span></div>`).join("");
      h += `<p class=mu>${w.approvals.length} of ${orgs.length} organizers signed${w.approved ? " · approved" : ""}</p>`;
      if (isOrg && !w.approved && !w.approvals.some((a) => a.toBase58() === meS)) h += `<button class=btn onclick="act('approve','${id}')">Approve my share</button>`;
      if (w.approved && me) h += `<button class=btn onclick="act('claim','${id}')">Claim my share</button>`;
    }
  }
  return h + "</div>";
}
function createForm() {
  return `<div class=pn><h3>Create an event on-chain</h3>
  <label class=lb>Title<input class=in id=title placeholder="Uyo Chess Open"></label>
  <div class=g2><label class=lb>Price (USDC, 0 = free)<input class=in id=price type=number value=1></label><label class=lb>Tickets<input class=in id=cap type=number value=5></label></div>
  <label class=lb>Date and time<input class=in id=when type=datetime-local></label>
  <label class=lb>Co-organizer wallet addresses (optional, comma separated)<input class=in id=orgs placeholder="Everyone must approve payouts"></label>
  <button class=btn onclick="create()">Publish event</button></div>
  <div class=pn><label class=lb>Open an event by its address<input class=in id=addr placeholder="Event account address"></label><button class="btn s" onclick="addEvent()">Open</button></div>`;
}
async function refresh() {
  $("prog").innerHTML = "Program " + link("address", CFG.PROGRAM_ID) + " · devnet";
  $("walletBox").innerHTML = await wallet();
  $("createBox").innerHTML = me && !staff ? createForm() : "";
  const list = staff ? [staff] : load().slice().reverse(); let h = "";
  for (const ev of list) {
    try { const P = new W.PublicKey(ev.pda), e = await C.fetchAcc(conn, P, "Event"); h += card(ev, e, e ? await C.fetchAcc(conn, C.pdaWithdrawal(P), "Withdrawal") : null); }
    catch (x) { h += `<div class=pn class=er>Could not load ${short(ev.pda)}</div>`; }
  }
  $("events").innerHTML = (staff ? `<h3>Gate scanner</h3>` : list.length ? "<h3>Your events</h3>" : "") + h;
}
(function boot() {
  const m = location.hash.match(/^#gate=([1-9A-HJ-NP-Za-km-z]+)\.([0-9a-f]+)/);
  if (m) staff = { pda: m[1], gate: m[2], title: "Staff scanner" };
  refresh();
})();
