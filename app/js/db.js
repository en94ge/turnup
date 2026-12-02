/* TurnUp data layer: Supabase (profiles, events, likes, comments, ticket copies, alerts).
   Sign-in is "Sign in with Solana": the Phantom wallet signs one message and Supabase starts a session. */
(function (root) {
  const CFG = root.TURNUP;
  const sb = root.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
  const sha256 = async (s) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const phantom = () => (root.phantom && root.phantom.solana) || root.solana;

  const DB = {
    sb,
    // ---- sign in ----
    async signIn() {
      const p = phantom();
      if (!p) throw new Error("Install the Phantom wallet extension and switch it to Devnet.");
      await p.connect();
      ok(await sb.auth.signInWithWeb3({ chain: "solana", statement: "Sign in to TurnUp. This does not cost anything.", wallet: p }));
      const w = ok(await sb.rpc("wallet")); // the address the database sees for this session
      if (!w) throw new Error("Signed in, but the database cannot see your wallet address. Run the check in supabase/SETUP.md.");
      return w;
    },
    async wallet() { const { data } = await sb.auth.getSession(); return data.session ? ok(await sb.rpc("wallet")) : null; },
    signOut: () => sb.auth.signOut(),

    // ---- profile (private) ----
    saveProfile: async (wallet, f) => ok(await sb.from("profiles").upsert({ wallet, ...f }).select().single()),
    myProfile: async (wallet) => ok(await sb.from("profiles").select("*").eq("wallet", wallet).maybeSingle()),

    // ---- events and feed ----
    feed: async (category) => { let q = sb.from("event_feed").select("*").order("created_at", { ascending: false }); if (category && category !== "All") q = q.eq("category", category); return ok(await q); },
    trending: async () => ok(await sb.from("event_feed").select("*").order("like_count", { ascending: false }).limit(5)),
    event: async (id) => ok(await sb.from("event_feed").select("*").eq("id", id).single()),
    // Creates the row and a secret staff token. Only a hash of the token is stored.
    async createEvent(row) {
      const token = hex(crypto.getRandomValues(new Uint8Array(24)));
      const event = ok(await sb.from("events").insert({ ...row, staff_token_hash: await sha256(token) }).select().single());
      return { event, staffToken: token };
    },
    setStatus: async (id, status) => ok(await sb.from("events").update({ status }).eq("id", id)),
    async uploadBanner(file, wallet) {
      const path = wallet + "/" + Date.now() + "-" + file.name.replace(/[^\w.]/g, "_");
      ok(await sb.storage.from("banners").upload(path, file));
      return sb.storage.from("banners").getPublicUrl(path).data.publicUrl;
    },

    // ---- likes and comments ----
    async toggleLike(eventId, wallet, liked) {
      return liked ? ok(await sb.from("likes").delete().eq("event_id", eventId).eq("wallet", wallet))
                   : ok(await sb.from("likes").insert({ event_id: eventId, wallet }));
    },
    myLikes: async (wallet) => (ok(await sb.from("likes").select("event_id").eq("wallet", wallet))).map((r) => r.event_id),
    comments: async (eventId) => ok(await sb.from("comments").select("*").eq("event_id", eventId).order("created_at")),
    addComment: async (eventId, wallet, body) => ok(await sb.from("comments").insert({ event_id: eventId, wallet, body }).select().single()),

    // ---- tickets (a fast copy of what is on-chain) ----
    recordTicket: async (eventId, index, owner, sig) => ok(await sb.from("tickets").insert({ event_id: eventId, ticket_index: index, owner, tx_sig: sig })),
    myTickets: async (wallet) => ok(await sb.from("tickets").select("*, events(*)").eq("owner", wallet).order("created_at", { ascending: false })),
    eventTickets: async (eventId) => ok(await sb.from("tickets").select("*").eq("event_id", eventId).order("ticket_index")),
    staffCheckIn: async (eventId, index, token) => ok(await sb.rpc("staff_check_in", { p_event: eventId, p_index: index, p_token: token })),
    markRefunded: async (eventId, index) => ok(await sb.rpc("mark_refunded", { p_event: eventId, p_index: index })),

    // ---- payouts and alerts ----
    saveProposal: async (eventId, initiator, shares) => ok(await sb.from("payouts").upsert({ event_id: eventId, initiator, shares, approvals: [initiator] })),
    payout: async (eventId) => ok(await sb.from("payouts").select("*").eq("event_id", eventId).maybeSingle()),
    approveProposal: async (eventId, wallet, approvals, all) => ok(await sb.from("payouts").update({ approvals: [...approvals, wallet], status: all ? "approved" : "proposed" }).eq("event_id", eventId)),
    notifyOrganizers: async (eventId, kind, body, payload) => ok(await sb.rpc("notify_organizers", { p_event: eventId, p_kind: kind, p_body: body, p_payload: payload || {} })),
    alerts: async () => ok(await sb.from("notifications").select("*").eq("read", false).order("created_at", { ascending: false })),
    markRead: async (id) => ok(await sb.from("notifications").update({ read: true }).eq("id", id)),

    // ---- live updates ----
    live(table, filter, cb) {
      const ch = sb.channel(table + "-" + Math.random().toString(36).slice(2))
        .on("postgres_changes", { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, cb).subscribe();
      return () => sb.removeChannel(ch);
    },
  };
  root.DB = DB;
})(window);
