-- Run this once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  status text not null,
  current_period_end timestamptz not null,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
-- Only Vercel's server-side service role reads/writes subscriptions. Never expose that key in the browser.

create table if not exists public.newsletter_signups (
  id bigint generated always as identity primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);
alter table public.newsletter_signups enable row level security;
grant insert on public.newsletter_signups to anon, authenticated;
create policy "Anyone can subscribe to newsletter" on public.newsletter_signups
  for insert to anon, authenticated with check (length(email) between 5 and 320);
