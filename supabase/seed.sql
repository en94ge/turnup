-- Optional: sample events so the feed is not empty. They are labelled "sample" and are not on-chain.
insert into public.profiles (wallet, display_name, liveness_verified_at) values
  ('SampleOrganizer1111111111111111111111111111', 'Pulse Live NG', now()),
  ('SampleOrganizer2222222222222222222222222222', 'Uyo Chess Club', now())
on conflict (wallet) do nothing;
insert into public.events (creator, title, description, category, venue, lat, lng, starts_at, price_usdc, capacity, organizers, sample) values
  ('SampleOrganizer1111111111111111111111111111', 'Afrobeats Night Live', 'A night of live Afrobeats in Uyo.', 'Music', 'Uyo Stadium Annex', 5.0330, 7.9170, now() + interval '10 days', 10, 500, '{SampleOrganizer1111111111111111111111111111}', true),
  ('SampleOrganizer2222222222222222222222222222', 'Uyo Chess Open', 'Rapid chess tournament. Your ticket is your entry.', 'Games', 'Uyo City Library', 5.0377, 7.9128, now() + interval '14 days', 3, 120, '{SampleOrganizer2222222222222222222222222222}', true),
  ('SampleOrganizer1111111111111111111111111111', 'Grassroots Cup Final', 'Community football final. Come support the teams.', 'Sports', 'Ibom Community Pitch', 5.0440, 7.9300, now() + interval '8 days', 2, 800, '{SampleOrganizer1111111111111111111111111111}', true);
