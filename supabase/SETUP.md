# Supabase setup (about 10 minutes)

1. **Project.** supabase.com > your project (or New project). Pick a region close to Nigeria (Cape Town or London).
2. **Turn on wallet sign-in.** Authentication > Sign In / Providers > **Web3 Wallet** > enable **Solana** > Save.
3. **Create the tables.** SQL Editor > New query. Paste all of `schema.sql` > **Run**. You should see "Success". Then paste `seed.sql` > Run (optional sample events).
4. **Copy your keys.** Project Settings > API: copy **Project URL** and the **anon public** key into `app/js/config.js` as `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Never use the `service_role` key in the app.
5. **Check it.** Serve the app (`npx serve app`) and open `/setup-check.html`. Click the button. You should see 4 green ticks.

## If "the database cannot see your wallet address"
Run this in the SQL Editor right after signing in once, and send me the result:
```sql
select raw_user_meta_data, (select jsonb_agg(identity_data) from auth.identities i where i.user_id = u.id) as identities
from auth.users u order by created_at desc limit 1;
```
