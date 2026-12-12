-- VVM Details: Christmas offer code VVM50 ($50 off). The homepage pop-up and banner appear ONLY after this is run.
-- Paste ALL of this into Supabase > SQL Editor > New query > Run. Safe to run twice.
-- uses_limit 1000 = up to 1000 bookings (the most the admin allows). Change it in Supabase if you want fewer.
-- After the season: admin > Rewards > turn VVM50 off (or run the last line below). The pop-up and banner also hide themselves on Jan 1, 2027.
insert into public.discount_codes (code, amount_cents, uses_limit, active)
values ('VVM50', 5000, 1000, true)
on conflict (code) do nothing;
select code, amount_cents / 100 as dollars_off, uses_limit, active from public.discount_codes where code = 'VVM50';
-- To turn it off later:  update public.discount_codes set active = false where code = 'VVM50';
