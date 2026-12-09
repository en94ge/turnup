/* TurnUp app: Phantom first. Real data comes from Supabase, real money from the Solana program. */
const W = solanaWeb3, C = TurnUp, CFG = TURNUP, MINT = CFG.MINT;
const conn = new W.Connection(CFG.RPC, "confirmed");
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const short = (s) => s.slice(0, 4) + "…" + s.slice(-4);
const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
const getPhantom = () => (window.phantom && window.phantom.solana) || window.solana;
const P = { home: "M3 11l9-8 9 8M5 9.5V20h14V9.5", ticket: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10", wallet: "M3 7a2 2 0 0 1 2-2h13v3M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1zM16 14h.01", plus: "M12 5v14M5 12h14", heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z", msg: "M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z", back: "M19 12H5M12 19l-7-7 7-7", pin: "M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4", link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1", scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16", shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", user: "M19 21a7 7 0 0 0-14 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", music: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", sports: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20", games: "M6 12h4M8 10v4M15 13h.01M18 11h.01M17.3 5H6.7a4 4 0 0 0-3.9 3.1l-1.7 7.5A2.5 2.5 0 0 0 3.5 19c.8 0 1.5-.4 2-1l1.9-2.5h9.2l1.9 2.5c.5.6 1.2 1 2 1a2.5 2.5 0 0 0 2.4-3.4l-1.7-7.5A4 4 0 0 0 17.3 5z", tech: "M16 18l6-6-6-6M8 6l-6 6 6 6" };
const ic = (n, s = 18) => `<svg width=${s} height=${s} viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round><path d="${P[n]}"/></svg>`;
const VF = '<svg width=15 height=15 viewBox="0 0 24 24"><circle cx=12 cy=12 r=11 fill="var(--ac)"/><path d="M7 12.5l3.2 3.2L17 9" stroke=#fff stroke-width=2.4 fill=none stroke-linecap=round stroke-linejoin=round /></svg>';
const CAT = { Music: { c: "#d6336c", i: "music" }, Sports: { c: "#1f9d55", i: "sports" }, Games: { c: "#d9822b", i: "games" }, Tech: { c: "#3b6cf0", i: "tech" }, Other: { c: "#6e6e76", i: "ticket" } };
const F = (l, id, x = "") => `<label class=lb>${l}<input class=in id=${id} ${x}></label>`;
const when = (d) => (d ? new Date(d).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "Date to be announced");
const S = { me: null, pk: null, prof: null, feed: [], liked: new Set(), cat: "All", v: "load", ev: null, cm: [], bal: null, tix: [], mine: [], stats: null, alerts: [], ch: null, wd: null, scan: null };
function toast(m) { const t = $("toast"); t.textContent = m; t.className = "show"; clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ""), 3200); }
function go(v) { S.v = v; if (v == "manage" && !S.ch && S.ev) { manageLoad(S.ev.id).catch(() => nav("host")); } render(); scrollTo(0, 0); const a = $("app"); a.classList.remove("pg"); void a.offsetWidth; a.classList.add("pg"); }
const FRIENDLY = { "0x7dc": "Only the wallet that created this event can do this. Switch to the creator's wallet in Phantom.", "0xbc4": "A required account is not set up yet. If this is a payout, the platform setup (init-config) has not been run.", "0x1770": "Some details are not valid.", "0x1771": "This event is closed.", "0x1772": "This event is sold out.", "0x1773": "Your wallet is not allowed to do this.", "0x1774": "Already used or approved.", "0x1775": "Not enough tickets are checked in yet.", "0x1776": "The payout is not fully approved yet.", "0x1777": "Nothing to claim.", "0x1778": "A refund is not available yet." };
const nice = (m) => { const x = /custom program error: (0x[0-9a-f]+)/i.exec(m); return (x && FRIENDLY[x[1].toLowerCase()]) || m; };
async function run(fn) { try { await fn(); } catch (e) { toast(nice(String((e && e.message) || e)).slice(0, 150)); console.error(e); } }
function qr(c) { try { const q = qrcode(0, "M"); q.addData(c); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0 }); } catch (e) { return "<b>" + esc(c) + "</b>"; } }
function card(e) {
  const k = CAT[e.category] || CAT.Other, pc = Math.round((e.tickets_sold / e.capacity) * 100);
  return `<div class=row onclick="openEvent('${e.id}')"><div class=th style="--c:${k.c}">${ic(k.i, 26)}</div><div class=fl><b>${esc(e.title)}</b><span class=mu>${when(e.starts_at)}</span><span class=mu>${esc(e.venue || "")}</span><div class=bar><i style="width:${pc}%"></i></div><span class="mu ic">${ic("heart", 13)} ${e.like_count} &nbsp;${ic("msg", 13)} ${e.comment_count}${e.sample ? " &nbsp;· Sample" : ""}</span></div><div class=rt><b>${+e.price_usdc ? "$" + e.price_usdc : "Free"}</b><span class=mu>${e.tickets_sold}/${e.capacity}</span></div></div>`;
}
function tr() { return '<div class=tr>' + [...S.feed].sort((a, b) => b.like_count - a.like_count).slice(0, 3).map((e) => `<div class=tc onclick="openEvent('${e.id}')" style="--c:${(CAT[e.category] || CAT.Other).c}">${ic((CAT[e.category] || CAT.Other).i, 22)}<b>${esc(e.title)}</b><span class=mu>${e.like_count} likes · ${e.comment_count} comments</span></div>`).join("") + "</div>"; }

const V = {
  scan: () => scanView(),
  load: () => `<div class=ld onclick="boot(1)"><div class=logo><i>${ic("ticket", 19)}</i>TurnUp</div><div class=pc id=pc>0%</div><p class=mu id=ls style="margin-top:6px">Starting up</p><div class=trk><div class=pfill id=pf></div><div class=tkt id=tk><span>${ic("ticket", 22)}</span></div></div></div>`,
  gate: () => `<div class=hero><div class=logo><i>${ic("ticket", 19)}</i>TurnUp</div><h1 style="font-size:34px">Host it. Fill it.<br>Get paid when they turn up.</h1><p class=mu style="font-size:16px;margin:14px 0 28px">Connect your Phantom wallet to begin. Every payment asks you to approve it in Phantom, and ticket money waits in a vault on Solana until people really turn up.</p><button class=btn onclick="connect()">${ic("wallet", 18)} Connect Phantom</button><p class=mu style="margin-top:12px">New to Phantom? Install the browser extension, switch it to Devnet, then come back.</p></div>`,
  feed: () => `<div class=hd><div><h1>Discover</h1><span class=mu>Upcoming events</span></div><div class=pill onclick="openWallet()">${ic("wallet", 16)} ${S.bal ? S.bal.usdc + " USDC" : "Wallet"}</div></div><h3 style="margin-bottom:8px">Trending</h3>${tr()}<div class=ch>${["All", "Music", "Sports", "Games", "Tech"].map((c) => `<b class="${c == S.cat ? "on" : ""}" onclick="setCat('${c}')">${c}</b>`).join("")}</div>${S.feed.map(card).join("") || '<p class=mu style="padding:20px 0">No events yet. Be the first to host one.</p>'}`,
  event: () => {
    const e = S.ev, k = CAT[e.category] || CAT.Other, pc = Math.round((e.tickets_sold / e.capacity) * 100), liked = S.liked.has(e.id), price = +e.price_usdc;
    const q = e.lat ? e.lat + "," + e.lng : encodeURIComponent((e.venue || "") + " Uyo");
    return `<button class=bk onclick="go('feed')">${ic("back")} Back</button><div class=cv style="--c:${k.c}">${e.banner_url ? `<img src="${esc(e.banner_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:14px">` : ic(k.i, 60)}</div><span class=tag style="--c:${k.c}">${e.category}</span><h1 style="margin:10px 0 14px">${esc(e.title)}</h1>
    <div class=sec><p class=ic style="display:flex;margin-bottom:8px">${ic("cal")} ${when(e.starts_at)}</p><p class=ic style="display:flex">${ic("pin")} ${esc(e.venue || "Venue to be announced")}</p><div class=map><svg viewBox="0 0 300 96" preserveAspectRatio="none"><path d="M0 60L300 30M90 0L130 96M210 0L250 96M0 20L300 74" stroke="var(--bd)" stroke-width="6" fill="none"/></svg><span class=mp>${ic("pin", 30)}</span><a class="btn s sm" href="https://www.google.com/maps/search/?api=1&query=${q}" target=_blank rel=noopener>Directions</a></div></div>
    ${e.description ? `<div class=sec><p>${esc(e.description)}</p></div>` : ""}
    <div class=sec><div class=rw><b>${e.tickets_sold} of ${e.capacity} registered</b><span class=mu>${pc}%</span></div><div class=bar><i style="width:${pc}%"></i></div><div class=rw style="margin-top:14px"><h2>${price ? "$" + price + " USDC" : "Free"}</h2><span class=pill onclick="like()"><span style="color:${liked ? "var(--er)" : "inherit"}">${ic("heart", 16)}</span> ${e.like_count}</span></div>
    <button class=btn onclick="buy()" ${e.sample || e.status != "open" || e.tickets_sold >= e.capacity ? "disabled" : ""}>${e.sample ? "Sample event" : e.tickets_sold >= e.capacity ? "Sold out" : price ? "Buy ticket · approve in Phantom" : "Register · approve in Phantom"}</button>
    ${price && !e.sample ? `<div class=note>${ic("lock", 16)}<span>Your payment waits in a vault on Solana. The organizer is paid only after 80% of tickets are checked in. If the event doesn’t happen, you can claim a refund.</span></div>` : ""}</div>
    <div class=sec><h3 style="margin-bottom:10px">Comments (${S.cm.length})</h3>${S.cm.map((c) => `<p style="margin:8px 0"><b>${short(c.wallet)}</b> <span class=mu>${esc(c.body)}</span></p>`).join("")}<div class=rw><input class=in style="margin:0" id=cmt placeholder="Add a comment"><button class="btn sm" onclick="comment()">Post</button></div></div>`;
  },
  tickets: () => `<h1 style="margin-bottom:6px">My tickets</h1>${S.tix.map((t) => `<div class=pn><h3>${esc(t.events.title)}</h3><p class=mu>${when(t.events.starts_at)} · ${esc(t.events.venue || "")}</p><div class=qr>${qr("TU|" + t.event_id + "|" + t.ticket_index)}</div><p style="text-align:center"><b>Ticket #${t.ticket_index}</b><br><span class="${t.checked_in ? "er" : "ok"}">${t.refunded ? "Refunded" : t.checked_in ? "Used" : "Valid for one entry"}</span></p>${t.events.status == "cancelled" && !t.refunded ? `<button class="btn s" onclick="refundTicket('${t.event_id}',${t.ticket_index})">Claim refund</button>` : ""}</div>`).join("") || '<p class=mu style="padding:16px 0">No tickets yet. Find an event in Discover.</p>'}`,
  wallet: () => `<h1 style="margin-bottom:6px">Wallet</h1><div class=pn><span class=mu>Connected with Phantom</span><p class=b><a href="https://explorer.solana.com/address/${S.me}?cluster=devnet" target=_blank rel=noopener style="color:var(--ac)">${short(S.me)}</a></p><h1 style="font-size:34px;margin:6px 0">${S.bal ? S.bal.usdc : "…"} <span class=mu style="font-weight:500">USDC</span></h1><p class=mu>${S.bal ? S.bal.sol.toFixed(3) : "…"} SOL for network fees</p></div><div class=g2><a class="btn s" style="text-decoration:none" href="https://faucet.circle.com" target=_blank rel=noopener>Get test USDC</a><a class="btn s" style="text-decoration:none" href="https://faucet.solana.com" target=_blank rel=noopener>Get devnet SOL</a></div>${pollarPanel()}<div class=note>${ic("shield", 16)}<span>This is your real Phantom wallet on Solana devnet. Every payment asks Phantom to approve it, and TurnUp never holds your keys.</span></div><button class="btn s" onclick="refreshBal().then(render)">Refresh balance</button><button class="btn s" onclick="disconnect()">Disconnect</button>`,
  host: () => !(S.prof && S.prof.liveness_verified_at) ? `<h1 style="margin-bottom:6px">Host events</h1><div class=pn>${ic("shield", 26)}<h2 style="margin:10px 0 6px">Verify you are real</h2><p class=mu>Hosts confirm a name, a phone number and a live face check before publishing, so guests know a real person is behind each event.</p><button class=btn onclick="go('verify')">Start verification</button></div>` : `<div class=hd><h1>Host</h1><span class="ic ok" style="font-size:14px">${VF} Verified</span></div><button class=btn style="margin-top:0" onclick="go('create')">${ic("plus", 16)} Create event</button><a class="btn s" style="text-decoration:none" href="live.html">Scanner and payouts</a>${S.alerts.map((a) => `<div class=note style="color:var(--tx);align-items:center"><span style="flex:1">${esc(a.body)}</span><button class="btn sm" onclick="openAlert('${a.id}','${a.event_id}')">Review</button></div>`).join("")}<h3 style="margin-top:20px">Your events</h3>${S.mine.map(card).join("") || '<p class=mu style="padding:8px 0">You have not created any events yet.</p>'}`,
  verify: () => `<button class=bk onclick="go('host')">${ic("back")} Back</button><h1>Verify you are real</h1>${F("Display name", "vn", 'value="' + esc((S.prof && S.prof.display_name) || "") + '"')}${F("Phone number", "vi", 'type=tel placeholder="+234 800 000 0000"')}<div id=rg>${ic("user", 64)}<video id=vd muted playsinline></video></div><p id=vs class=mu style="text-align:center">Position your face inside the circle</p><button class=btn id=vb onclick="scanFace()">Start face check</button>`,
  create: () => `<button class=bk onclick="go('host')">${ic("back")} Back</button><h1>Create event</h1>${F("Event title", "ct")}<label class=lb>Category<select class=in id=cc>${["Music", "Sports", "Games", "Tech", "Other"].map((c) => `<option>${c}</option>`).join("")}</select></label>${F("Description", "cd2")}${F("Date and time", "cdt", "type=datetime-local")}${F("Venue", "cv")}<div class=g2>${F("Price (USDC, 0 = free)", "cp", "type=number value=1")}${F("Tickets available", "cn", "type=number value=20")}</div>${F("Co-organizer wallet addresses (optional)", "co", 'placeholder="Everyone must approve payouts"')}<label class=lb>Banner (optional)<input class=in id=cf type=file accept="image/*"></label><button class=btn onclick="publish()">Publish event · approve in Phantom</button><p class=mu>Publishing costs a small network fee (a few cents of devnet SOL).</p>`,
  manage: () => {
    const e = S.ev, c = S.ch; if (!c) return "<p class=mu>Loading…</p>";
    const price = c.price / 1e6, pc = c.sold ? Math.round((c.checked_in * 100) / c.sold) : 0, orgs = c.organizers.map((o) => o.toBase58()), meIs = orgs.includes(S.me), isCreator = c.creator.toBase58() === S.me, w = S.wd;
    const st = JSON.parse(localStorage.getItem("turnup_staff_" + e.id) || "null"), base = location.href.split("#")[0];
    const status = c.settled ? "Paid out" : c.cancelled ? "Cancelled · refunds open" : pc >= 80 ? "Unlocked" : "Locked";
    let p = `<div class=pn><h3>Payout</h3>`;
    if (c.cancelled) p += `<p class=mu>This event was cancelled. Buyers can claim refunds.</p>`;
    else if (!w) {
      if (!meIs) p += `<p class=mu>Only organizers can propose a payout.</p>`;
      else if (pc < 80) p += `<p class=mu>Locked until 80% of tickets are checked in.</p>`;
      else p += `<p class=mu>Platform fee is 0.5%. You keep what you do not assign.</p>` + orgs.filter((o) => o !== S.me).map((o) => F(short(o) + " gets (USDC)", "sp_" + o, "type=number placeholder=0")).join("") + `<button class=btn onclick="proposePayout()">${orgs.length > 1 ? "Propose payout" : "Withdraw"} · approve in Phantom</button>`;
    } else {
      const mine = w.shares.find((x) => x.owner.toBase58() === S.me);
      p += w.shares.map((x) => `<div class=rw><span>${short(x.owner.toBase58())}</span><span>$${x.amount / 1e6}${x.claimed ? " · claimed" : ""}</span></div>`).join("") + `<p class=mu>${w.approvals.length} of ${orgs.length} signed${w.approved ? " · approved" : ""}</p>`;
      if (meIs && !w.approved && !w.approvals.some((a) => a.toBase58() === S.me)) p += `<button class=btn onclick="approvePayout()">Approve my share${mine ? " ($" + mine.amount / 1e6 + ")" : ""}</button>`;
      if (w.approved && mine && !mine.claimed) p += `<button class=btn onclick="claimPayout()">Claim my $${mine.amount / 1e6}</button>`;
    }
    p += "</div>";
    return `<button class=bk onclick="nav('host')">${ic("back")} Host</button><h1 style="margin-bottom:6px">${esc(e.title)}</h1><p class=mu>${status}</p><div class=g2><div class=st><span class=mu>Registered</span><b>${c.sold}/${c.capacity}</b></div><div class=st><span class=mu>Collected</span><b>$${(c.sold * price).toFixed(2)}</b></div></div>
    <div class=pn><h3 class=ic>${ic("scan")} Gate</h3><div class=bar style="margin:12px 0"><i style="width:${Math.min(100, pc)}%"></i><u></u></div><p class=mu>${c.checked_in} checked in (${pc}%). Payout unlocks at 80%.</p><button class=btn onclick="openScan()">Open gate scanner</button>${st ? `<button class="btn s" onclick="copyStaff('${base}#gate=${e.event_pda}.${st.gate}.${e.id}.${st.token}')">${ic("link", 16)} Copy staff link</button>` : ""}</div>${p}${isCreator && !c.settled && !c.cancelled ? `<button class="btn s" onclick="cancelEvent()">Cancel event (opens refunds)</button>` : meIs && !c.settled && !c.cancelled ? `<p class=mu style="margin-top:12px">Only the event creator (${short(c.creator.toBase58())}) can cancel this event.</p>` : ""}`;
  },
};
function render() {
  $("app").innerHTML = V[S.v]();
  const n = $("nav"), T = [["feed", "home", "Discover"], ["tickets", "ticket", "Tickets"], ["wallet", "wallet", "Wallet"], ["host", "plus", "Host"]];
  n.style.display = S.me && !["load", "gate"].includes(S.v) ? "block" : "none";
  n.innerHTML = "<div>" + T.map((t) => `<b class="${S.v == t[0] ? "on" : ""}" onclick="nav('${t[0]}')">${ic(t[1], 22)}${t[2]}</b>`).join("") + "</div>";
  if (S.v == "load") runLoad();
}

// ---------- data ----------
async function loadFeed() { S.feed = await DB.feed(S.cat); S.mine = S.me ? S.feed.filter((e) => (e.organizers || []).includes(S.me)) : []; }
async function refreshBal() {
  const sol = (await conn.getBalance(S.pk)) / 1e9; let usdc = 0;
  try { usdc = (await conn.getTokenAccountBalance(C.ata(S.pk, MINT))).value.uiAmount || 0; } catch (e) {}
  S.bal = { sol, usdc };
}
window.nav = (v) => run(async () => {
  if (v == "feed") await loadFeed(); if (v == "tickets") S.tix = await DB.myTickets(S.me); if (v == "wallet") { go("wallet"); await refreshBal(); return render(); }
  if (v == "host") { await loadFeed(); S.alerts = await DB.alerts().catch(() => []); }
  go(v);
});
window.openWallet = () => nav("wallet");
window.setCat = (c) => run(async () => { S.cat = c; await loadFeed(); render(); });
window.openEvent = (id) => run(async () => { if (S.v == "host") return manageLoad(id); S.ev = await DB.event(id); S.cm = await DB.comments(id); go("event"); });
window.like = () => run(async () => { const e = S.ev, on = S.liked.has(e.id); await DB.toggleLike(e.id, S.me, on); on ? S.liked.delete(e.id) : S.liked.add(e.id); e.like_count += on ? -1 : 1; render(); });
window.comment = () => run(async () => { const t = $("cmt").value.trim(); if (!t) return; await DB.addComment(S.ev.id, S.me, t); S.cm = await DB.comments(S.ev.id); render(); });
window.copyStaff = (u) => { try { navigator.clipboard.writeText(u); } catch (e) {} toast("Staff link copied. Volunteers open it to scan tickets."); };

// ---------- wallet and chain ----------
async function send(ixs, kp) {
  const t = new W.Transaction().add(...ixs), { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
  t.recentBlockhash = blockhash; t.feePayer = kp ? kp.publicKey : S.pk;
  // Pollar routes the signing request to the connected wallet, and Phantom asks the user to approve.
  let raw;
  if (kp) { t.sign(kp); raw = t.serialize(); } // the gate key signs for volunteers
  else raw = Pollar.ready() ? await Pollar.signTx(t) : (await getPhantom().signTransaction(t)).serialize();
  const sig = await conn.sendRawTransaction(raw);
  await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  return sig;
}
window.connect = () => run(async () => {
  if (!CFG.SUPABASE_URL) throw new Error("Add your Supabase URL and key in js/config.js");
  toast("Approve in Phantom…"); S.me = await DB.signIn(); S.pk = new W.PublicKey(S.me);
  try { toast("Approve the Pollar sign-in in Phantom…"); await Pollar.login(); } catch (e) { toast("Pollar sign-in skipped: " + String(e.message).slice(0, 70)); }
  S.prof = await DB.myProfile(S.me); S.liked = new Set(await DB.myLikes(S.me)); await loadFeed(); refreshBal().catch(() => {}); watchAlerts(); go("feed");
});
window.disconnect = () => run(async () => { await DB.signOut(); try { await getPhantom().disconnect(); } catch (e) {} S.me = null; go("gate"); });
window.buy = () => run(async () => {
  const e = S.ev, price = +e.price_usdc, P0 = new W.PublicKey(e.event_pda);
  await refreshBal(); if (price > S.bal.usdc) { toast("You need " + price + " USDC. Get test USDC first."); return nav("wallet"); }
  toast("Approve the payment in Phantom…");
  const ch = await C.fetchAcc(conn, P0, "Event"), sig = await send(C.B.buyTicket(S.pk, MINT, P0, ch.sold));
  await DB.recordTicket(e.id, ch.sold, S.me, sig); toast("Ticket confirmed on Solana"); await refreshBal(); nav("tickets");
});
window.publish = () => run(async () => {
  const price = parseFloat($("cp").value || 0), cap = parseInt($("cn").value, 10), title = $("ct").value.trim();
  if (title.length < 2 || !(cap > 0) || !(price >= 0)) throw new Error("Add a title, a price and a ticket count");
  await refreshBal(); if (S.bal.sol < 0.02) throw new Error("You need about 0.02 devnet SOL. Use the SOL faucet in Wallet.");
  const id = Date.now(), gate = W.Keypair.generate(), orgs = [S.me, ...$("co").value.split(/[\s,]+/).filter(Boolean)].slice(0, 4), at = $("cdt").value ? new Date($("cdt").value) : new Date(Date.now() + 3600e3);
  toast("Approve in Phantom…");
  const ixs = C.B.createEvent({ creator: S.pk, mint: MINT, id, price: Math.round(price * 1e6), capacity: cap, eventTime: Math.floor(at / 1000), thresholdBps: 8000, gate: gate.publicKey, organizers: orgs });
  ixs.push(W.SystemProgram.transfer({ fromPubkey: S.pk, toPubkey: gate.publicKey, lamports: 5_000_000 })); // fees for the gate scanner
  const sig = await send(ixs), pda = C.pdaEvent(S.pk, id).toBase58();
  const f = $("cf").files[0]; let banner = null; if (f) banner = await DB.uploadBanner(f, S.me).catch(() => null);
  const { event, staffToken } = await DB.createEvent({ event_pda: pda, chain_event_id: id, creator: S.me, title, description: $("cd2").value, category: $("cc").value, venue: $("cv").value, starts_at: at.toISOString(), price_usdc: price, capacity: cap, banner_url: banner, gate_pubkey: gate.publicKey.toBase58(), organizers: orgs, tx_sig: sig });
  localStorage.setItem("turnup_staff_" + event.id, JSON.stringify({ token: staffToken, gate: hex(gate.secretKey) }));
  const L = JSON.parse(localStorage.getItem("turnup_live") || "[]"); L.push({ pda, title, gate: hex(gate.secretKey) }); localStorage.setItem("turnup_live", JSON.stringify(L));
  await loadFeed(); toast("Event published on Solana"); try { await manageLoad(event.id); } catch (e) { nav("host"); }
});
window.scanFace = () => run(async () => {
  const name = $("vn").value.trim(), phone = $("vi").value.trim(); if (!name || !phone) throw new Error("Enter your name and phone number");
  $("vb").disabled = true; $("rg").classList.add("on");
  let cam = null; try { cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } }); $("vd").srcObject = cam; $("vd").play(); } catch (e) {}
  let live = false, failed = null;
  if (cam) { try { const r = await Face.run($("vd"), (t) => ($("vs").textContent = t)); live = r.ok; if (!r.ok) failed = r.failed; } catch (e) { console.warn("Live face model unavailable", e); } }
  if (failed) { cam.getTracks().forEach((t) => t.stop()); $("vb").disabled = false; $("rg").classList.remove("on"); $("vs").textContent = "Position your face inside the circle"; throw new Error("We could not see you finish: " + failed.toLowerCase() + ". Try again in good light."); }
  if (!live) { for (const t of ["Look straight at the camera", "Blink twice", "Turn your head to one side", "Smile", "Checking…"]) { $("vs").textContent = t; await new Promise((r) => setTimeout(r, 1100)); } toast("Guided check (live detection is unavailable on this device)"); }
  if (cam) cam.getTracks().forEach((t) => t.stop());
  S.prof = await DB.saveProfile(S.me, { display_name: name, phone, liveness_verified_at: new Date().toISOString() }); toast("Verified"); go("host");
});
function runLoad() {
  const T = [10, 50, 70, 100], M = ["Connecting to Solana", "Loading events", "Preparing the vault", "Ready"]; let i = 0, from = 0;
  const step = () => { if (S.v != "load") return; const to = T[i], t0 = performance.now(), f0 = from; $("tk").style.left = to + "%"; $("tk").style.transform = "translateX(-" + to + "%)"; $("pf").style.width = to + "%"; $("ls").textContent = M[i];
    (function f(n) { if (!$("pc")) return; const k = Math.min(1, (n - t0) / 800); $("pc").textContent = Math.round(f0 + (to - f0) * (1 - Math.pow(1 - k, 2))) + "%"; if (k < 1) requestAnimationFrame(f); })(t0);
    from = to; i++; if (i < T.length) setTimeout(step, 1000); else setTimeout(() => boot(1), 1100); };
  setTimeout(step, 250);
}
// Resume an earlier session quietly, otherwise ask the user to connect Phantom.
window.boot = (skip) => run(async () => {
  if (!skip) return render();
  if (S.v != "load") return;
  const sm = location.hash.match(/^#gate=([^.]+)\.([0-9a-f]+)\.([0-9a-f-]{36})\.([0-9a-f]+)/); if (sm) return openStaff(sm);
  try {
    const w = CFG.SUPABASE_URL ? await DB.wallet() : null, p = getPhantom();
    if (w && p) { const r = await p.connect({ onlyIfTrusted: true }); if (r.publicKey.toBase58() === w) { S.me = w; S.pk = r.publicKey; S.prof = await DB.myProfile(w); S.liked = new Set(await DB.myLikes(w)); await loadFeed(); refreshBal().catch(() => {}); Pollar.init().catch(() => {}); return go("feed"); } }
  } catch (e) {}
  go("gate");
});
render();

function pollarPanel() {
  const ok = Pollar.ready();
  return `<div class=pn><h3>Powered by Pollar</h3><p class=mu>${ok ? "Pollar session active. Signing requests and sends go through Pollar to your Phantom wallet." : "Connect Pollar to send USDC and route signing through Pollar."}</p>${ok ? F("Send USDC to", "pd", 'placeholder="Wallet address"') + F("Amount", "pa", "type=number placeholder=1") + `<button class=btn onclick="pollarSend()">Send with Pollar · approve in Phantom</button>` : `<button class=btn onclick="pollarLogin()">Connect Pollar</button>`}</div>`;
}
window.pollarLogin = () => run(async () => { toast("Approve the Pollar sign-in in Phantom…"); await Pollar.login(); toast("Pollar connected"); render(); });
window.pollarSend = () => run(async () => {
  const d = $("pd").value.trim(), a = $("pa").value; if (!d || !(+a > 0)) throw new Error("Enter an address and an amount"); new W.PublicKey(d);
  toast("Approve in Phantom…"); const r = await Pollar.send(d, a); toast("Sent" + (r.hash ? " · " + short(r.hash) : "")); await refreshBal(); render();
});

// ---------- organizer tools ----------
const unhex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));
async function manageLoad(id) {
  S.ev = await DB.event(id); const P0 = new W.PublicKey(S.ev.event_pda);
  S.ch = await C.fetchAcc(conn, P0, "Event"); S.wd = await C.fetchAcc(conn, C.pdaWithdrawal(P0), "Withdrawal"); go("manage");
}
window.loadManage = (id) => run(() => manageLoad(id));
window.openAlert = (id, eventId) => run(async () => { DB.markRead(id).catch(() => {}); S.alerts = S.alerts.filter((a) => a.id != id); await manageLoad(eventId); });
window.proposePayout = () => run(async () => {
  const c = S.ch, P0 = new W.PublicKey(S.ev.event_pda);
  const recipients = c.organizers.filter((o) => o.toBase58() !== S.me).map((o) => ({ owner: o, amount: Math.round(parseFloat($("sp_" + o.toBase58()).value || 0) * 1e6) }));
  toast("Approve in Phantom…"); await send(C.B.propose(S.pk, P0, recipients));
  const w = await C.fetchAcc(conn, C.pdaWithdrawal(P0), "Withdrawal");
  await DB.saveProposal(S.ev.id, S.me, w.shares.map((x) => ({ wallet: x.owner.toBase58(), amount: x.amount })));
  if (c.organizers.length > 1) await DB.notifyOrganizers(S.ev.id, "payout", "A payout was proposed for “" + S.ev.title + "”. Review your share and approve.", {});
  else await DB.setStatus(S.ev.id, "paid");
  toast("Payout proposed"); await manageLoad(S.ev.id);
});
window.approvePayout = () => run(async () => {
  const P0 = new W.PublicKey(S.ev.event_pda); toast("Approve in Phantom…"); await send(C.B.approve(S.pk, P0));
  const w = await C.fetchAcc(conn, C.pdaWithdrawal(P0), "Withdrawal");
  await DB.approveProposal(S.ev.id, S.me, w.approvals.map((a) => a.toBase58()).filter((a) => a !== S.me), w.approved);
  if (w.approved) await DB.setStatus(S.ev.id, "paid"); toast("Approved"); await manageLoad(S.ev.id);
});
window.claimPayout = () => run(async () => { toast("Approve in Phantom…"); await send(C.B.claimShare(S.pk, MINT, new W.PublicKey(S.ev.event_pda))); toast("USDC sent to your wallet"); await refreshBal(); await manageLoad(S.ev.id); });
window.cancelEvent = () => run(async () => { toast("Approve in Phantom…"); await send(C.B.cancel(S.pk, new W.PublicKey(S.ev.event_pda))); await DB.setStatus(S.ev.id, "cancelled"); toast("Event cancelled. Buyers can claim refunds."); await manageLoad(S.ev.id); });
window.refundTicket = (eventId, index) => run(async () => {
  const t = S.tix.find((x) => x.event_id == eventId && x.ticket_index == index);
  toast("Approve in Phantom…"); await send(C.B.refund(S.pk, MINT, new W.PublicKey(t.events.event_pda), index));
  await DB.markRefunded(eventId, index); toast("Refund sent to your wallet"); await refreshBal(); S.tix = await DB.myTickets(S.me); render();
});

// ---------- gate scanner (organizers and volunteers) ----------
function scanView() {
  const s = S.scan, e = s.ev;
  return `${s.staff ? "" : `<button class=bk onclick="loadManage('${e.id}')">${ic("back")} Back</button>`}<p class=mu>${s.staff ? "Staff scanner" : "Gate scanner"} · ${esc(e.title)}</p><h1>Scan tickets</h1>
  <div class=pn><div class=rw><span class=mu>Checked in</span><b id=scnt>${s.ci} / ${s.sold}</b></div><div class=bar><i id=sbar style="width:${s.sold ? Math.round((s.ci * 100) / s.sold) : 0}%"></i><u></u></div></div>
  <div class=pn style="padding:0;overflow:hidden;background:#111;height:200px;display:flex;align-items:center;justify-content:center;color:#bbb;position:relative"><video id=cv2 muted playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none"></video><span id=cmt2>Camera is off</span></div>
  <button class="btn s" onclick="startCam()">${ic("scan", 16)} Start camera scanner</button>${F("Or enter a ticket number", "tno", "type=number placeholder=0")}<button class=btn onclick="scanNo()">Check in</button><p id=sres style="font-weight:600"></p>`;
}
window.openScan = () => run(async () => {
  const st = JSON.parse(localStorage.getItem("turnup_staff_" + S.ev.id) || "null");
  S.scan = { ev: S.ev, gate: st ? W.Keypair.fromSecretKey(unhex(st.gate)) : null, token: st && st.token, staff: false, sold: S.ch.sold, ci: S.ch.checked_in }; go("scan");
});
async function openStaff(m) {
  const ev = await DB.event(m[3]), ch = await C.fetchAcc(conn, new W.PublicKey(ev.event_pda), "Event");
  S.scan = { ev, gate: W.Keypair.fromSecretKey(unhex(m[2])), token: m[4], staff: true, sold: ch.sold, ci: ch.checked_in }; go("scan");
}
async function checkInTicket(index) {
  const s = S.scan, e = s.ev, say = (ok, t) => { const r = $("sres"); if (r) { r.className = ok ? "ok" : "er"; r.textContent = t; } };
  try {
    const P0 = new W.PublicKey(e.event_pda), tk = await C.fetchAcc(conn, C.pdaTicket(P0, index), "Ticket");
    if (!tk) return say(0, "Ticket not found");
    if (tk.checked_in) return say(0, "Already used. Entry denied.");
    if (tk.refunded) return say(0, "Ticket was refunded. Entry denied.");
    say(1, "Checking in…");
    await send(C.B.checkIn(s.gate ? s.gate.publicKey : S.pk, P0, index), s.gate || undefined);
    (s.token ? DB.staffCheckIn(e.id, index, s.token) : DB.sb.from("tickets").update({ checked_in: true, checked_in_at: new Date().toISOString() }).eq("event_id", e.id).eq("ticket_index", index)).catch(() => {});
    s.ci++; if ($("scnt")) { $("scnt").textContent = s.ci + " / " + s.sold; $("sbar").style.width = Math.round((s.ci * 100) / s.sold) + "%"; }
    say(1, "Valid ticket #" + index + ". Entry granted.");
  } catch (x) { say(0, String((x && x.message) || x).slice(0, 100)); }
}
window.scanNo = () => { const n = parseInt($("tno").value, 10); if (isNaN(n)) return toast("Enter a ticket number"); checkInTicket(n); };
window.startCam = async () => {
  try {
    const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }), v = $("cv2"); v.srcObject = cam; v.style.display = "block"; $("cmt2").style.display = "none"; v.play();
    if (!("BarcodeDetector" in window)) return toast("Live QR reading works in Chrome on Android. Use the ticket number here.");
    const d = new BarcodeDetector({ formats: ["qr_code"] }); let last = "";
    const iv = setInterval(async () => {
      if (S.v != "scan") { clearInterval(iv); cam.getTracks().forEach((t) => t.stop()); return; }
      try { const r = await d.detect(v); if (r[0] && r[0].rawValue !== last) { last = r[0].rawValue; const m = /^TU\|([^|]+)\|(\d+)$/.exec(last.trim()); if (!m || m[1] !== S.scan.ev.id) { const x = $("sres"); x.className = "er"; x.textContent = "That is not a ticket for this event"; } else checkInTicket(+m[2]); } } catch (e) {}
    }, 700);
  } catch (e) { toast("Camera blocked. Use the ticket number."); }
};
function watchAlerts() { try { DB.live("notifications", null, (p) => { if (p.new && p.new.wallet === S.me) { S.alerts.unshift(p.new); toast("New alert: " + p.new.body.slice(0, 70)); if (S.v == "host") render(); } }); } catch (e) {} }
