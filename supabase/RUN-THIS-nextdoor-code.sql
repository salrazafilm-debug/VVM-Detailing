-- VVM Details: creates the discount code NEXTDOOR ($50 off, up to 30 uses).
-- Paste ALL of this into Supabase > SQL Editor > New query > Run. Safe to run twice (it will not make a second one).
-- A use is counted each time someone books with it. After 30 bookings the site says the code has been used up.
-- One discount per booking: the biggest one applies, so NEXTDOOR ($50) beats the $25 family discount and they do not add together.
insert into public.discount_codes (code, amount_cents, uses_limit, active)
values ('NEXTDOOR', 5000, 30, true)
on conflict (code) do nothing;
select code, amount_cents / 100 as dollars_off, uses_limit, active from public.discount_codes where code = 'NEXTDOOR';
