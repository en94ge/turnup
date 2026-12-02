-- TurnUp database for Supabase. Paste this whole file into the SQL Editor and click Run (safe to re-run).
-- Money and check-ins live on Solana. This database holds everything the chain should not: profiles,
-- event details, likes, comments, a fast copy of tickets and alerts.

create extension if not exists pgcrypto with schema extensions;

-- Wallet of the signed-in user (Supabase "Sign in with Solana"). Tries every place the address can live.
create or replace function public.wallet() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    auth.jwt() -> 'user_metadata' -> 'custom_claims' ->> 'address',
    auth.jwt() -> 'user_metadata' ->> 'address',
    (select coalesce(i.identity_data -> 'custom_claims' ->> 'address', i.identity_data ->> 'address')
       from auth.identities i where i.user_id = auth.uid() and i.provider = 'web3' limit 1));
$$;

create table if not exists public.profiles (
  wallet text primary key,
  display_name text,
  phone text,
  email text,
  liveness_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  event_pda text unique,                  -- the Event account on Solana
  chain_event_id bigint,                  -- id used when deriving that account
  creator text not null references public.profiles (wallet),
  title text not null check (char_length(title) between 2 and 120),
  description text,
  category text not null default 'Other' check (category in ('Music', 'Sports', 'Games', 'Tech', 'Other')),
  venue text,
  lat double precision,
  lng double precision,
  starts_at timestamptz,
  price_usdc numeric(12, 2) not null default 0 check (price_usdc >= 0),
  capacity int not null check (capacity > 0),
  banner_url text,
  gate_pubkey text,                       -- key that scans tickets on-chain
  staff_token_hash text,                  -- sha256 of the secret in the staff link
  organizers text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'cancelled', 'paid')),
  sample boolean not null default false,  -- demo rows that are not on-chain
  tx_sig text,
  created_at timestamptz not null default now()
);
create index if not exists events_starts_idx on public.events (starts_at);
create index if not exists events_category_idx on public.events (category);

create table if not exists public.likes (
  event_id uuid not null references public.events (id) on delete cascade,
  wallet text not null,
  created_at timestamptz not null default now(),
  primary key (event_id, wallet)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  wallet text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_event_idx on public.comments (event_id, created_at);

create table if not exists public.tickets (
  event_id uuid not null references public.events (id) on delete cascade,
  ticket_index int not null,
  owner text not null,
  tx_sig text,
  checked_in boolean not null default false,
  checked_in_at timestamptz,
  refunded boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (event_id, ticket_index)
);
create index if not exists tickets_owner_idx on public.tickets (owner);

create table if not exists public.payouts (
  event_id uuid primary key references public.events (id) on delete cascade,
  initiator text not null,
  shares jsonb not null default '[]',     -- [{wallet, amount}]
  approvals text[] not null default '{}',
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'claimed')),
  tx_sig text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  wallet text not null,                   -- who receives it
  kind text not null,
  event_id uuid references public.events (id) on delete cascade,
  body text not null,
  payload jsonb not null default '{}',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_wallet_idx on public.notifications (wallet, read);

-- Public view of profiles: no phone or email.
create or replace view public.public_profiles as
  select wallet, display_name, (liveness_verified_at is not null) as verified from public.profiles;

-- Feed with counters, ready to sort by what is trending.
create or replace view public.event_feed with (security_invoker = true) as
  select e.*,
    (select count(*) from public.likes l where l.event_id = e.id) as like_count,
    (select count(*) from public.comments c where c.event_id = e.id) as comment_count,
    (select count(*) from public.tickets t where t.event_id = e.id) as tickets_sold
  from public.events e;

-- ---------- Row level security ----------
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.tickets enable row level security;
alter table public.payouts enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "own profile read" on public.profiles;
drop policy if exists "own profile insert" on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read" on public.profiles for select using (wallet = public.wallet());
create policy "own profile insert" on public.profiles for insert with check (wallet = public.wallet());
create policy "own profile update" on public.profiles for update using (wallet = public.wallet()) with check (wallet = public.wallet());

drop policy if exists "events are public" on public.events;
drop policy if exists "creator inserts events" on public.events;
drop policy if exists "creator updates events" on public.events;
create policy "events are public" on public.events for select using (true);
create policy "creator inserts events" on public.events for insert with check (creator = public.wallet());
create policy "creator updates events" on public.events for update using (creator = public.wallet()) with check (creator = public.wallet());

drop policy if exists "likes are public" on public.likes;
drop policy if exists "like as yourself" on public.likes;
drop policy if exists "unlike yourself" on public.likes;
create policy "likes are public" on public.likes for select using (true);
create policy "like as yourself" on public.likes for insert with check (wallet = public.wallet());
create policy "unlike yourself" on public.likes for delete using (wallet = public.wallet());

drop policy if exists "comments are public" on public.comments;
drop policy if exists "comment as yourself" on public.comments;
drop policy if exists "delete own comment" on public.comments;
create policy "comments are public" on public.comments for select using (true);
create policy "comment as yourself" on public.comments for insert with check (wallet = public.wallet());
create policy "delete own comment" on public.comments for delete using (wallet = public.wallet());

drop policy if exists "tickets are public" on public.tickets;
drop policy if exists "buyer records ticket" on public.tickets;
drop policy if exists "organizers update tickets" on public.tickets;
create policy "tickets are public" on public.tickets for select using (true);
create policy "buyer records ticket" on public.tickets for insert with check (owner = public.wallet());
create policy "organizers update tickets" on public.tickets for update using (
  exists (select 1 from public.events e where e.id = event_id and public.wallet() = any (e.organizers)));

drop policy if exists "organizers read payouts" on public.payouts;
drop policy if exists "organizers write payouts" on public.payouts;
drop policy if exists "organizers update payouts" on public.payouts;
create policy "organizers read payouts" on public.payouts for select using (
  exists (select 1 from public.events e where e.id = event_id and public.wallet() = any (e.organizers)));
create policy "organizers write payouts" on public.payouts for insert with check (
  initiator = public.wallet() and exists (select 1 from public.events e where e.id = event_id and public.wallet() = any (e.organizers)));
create policy "organizers update payouts" on public.payouts for update using (
  exists (select 1 from public.events e where e.id = event_id and public.wallet() = any (e.organizers)));

drop policy if exists "read own notifications" on public.notifications;
drop policy if exists "update own notifications" on public.notifications;
create policy "read own notifications" on public.notifications for select using (wallet = public.wallet());
create policy "update own notifications" on public.notifications for update using (wallet = public.wallet()) with check (wallet = public.wallet());

-- ---------- Functions the app calls ----------
-- Volunteers have no wallet. The staff link carries a secret; its hash is stored with the event.
create or replace function public.staff_check_in(p_event uuid, p_index int, p_token text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from events where id = p_event
                 and staff_token_hash = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'invalid staff link';
  end if;
  update tickets set checked_in = true, checked_in_at = now()
   where event_id = p_event and ticket_index = p_index and not checked_in and not refunded;
  if not found then raise exception 'ticket not found or already used'; end if;
end $$;

create or replace function public.mark_refunded(p_event uuid, p_index int) returns void
language sql security definer set search_path = public as $$
  update tickets set refunded = true where event_id = p_event and ticket_index = p_index and owner = public.wallet();
$$;

-- An organizer alerts the other organizers (for example: "please approve my payout split").
create or replace function public.notify_organizers(p_event uuid, p_kind text, p_body text, p_payload jsonb default '{}')
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.wallet(); orgs text[];
begin
  select organizers into orgs from events where id = p_event;
  if me is null or orgs is null or not (me = any (orgs)) then raise exception 'not an organizer'; end if;
  insert into notifications (wallet, kind, event_id, body, payload)
    select o, p_kind, p_event, p_body, p_payload from unnest(orgs) o where o <> me;
end $$;

revoke all on function public.staff_check_in(uuid, int, text) from public;
revoke all on function public.mark_refunded(uuid, int) from public;
revoke all on function public.notify_organizers(uuid, text, text, jsonb) from public;
grant execute on function public.staff_check_in(uuid, int, text) to anon, authenticated;
grant execute on function public.mark_refunded(uuid, int) to authenticated;
grant execute on function public.notify_organizers(uuid, text, text, jsonb) to authenticated;
grant execute on function public.wallet() to anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.events, public.likes, public.comments, public.tickets, public.public_profiles, public.event_feed to anon, authenticated;
grant select, insert, update on public.profiles, public.events, public.tickets, public.payouts, public.notifications to authenticated;
grant insert, delete on public.likes, public.comments to authenticated;

-- ---------- Live updates (organizer feed, alerts, comments) ----------
do $$ declare t text; begin
  foreach t in array array['tickets', 'comments', 'likes', 'notifications', 'payouts'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;

-- ---------- Event banners ----------
insert into storage.buckets (id, name, public) values ('banners', 'banners', true) on conflict (id) do nothing;
drop policy if exists "banners are public" on storage.objects;
drop policy if exists "signed in users upload banners" on storage.objects;
create policy "banners are public" on storage.objects for select using (bucket_id = 'banners');
create policy "signed in users upload banners" on storage.objects for insert to authenticated with check (bucket_id = 'banners');
