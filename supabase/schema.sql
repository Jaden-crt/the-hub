-- Run this once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  paystack_customer_code text,
  paystack_subscription_code text,
  paystack_plan_code text,
  status text not null,
  current_period_end timestamptz not null,
  updated_at timestamptz not null default now()
);
-- Safe migration when upgrading the original Stripe-backed THE HUB schema.
alter table public.subscriptions alter column stripe_customer_id drop not null;
alter table public.subscriptions alter column stripe_subscription_id drop not null;
alter table public.subscriptions add column if not exists paystack_customer_code text;
alter table public.subscriptions add column if not exists paystack_subscription_code text;
alter table public.subscriptions add column if not exists paystack_plan_code text;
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
drop policy if exists "Anyone can subscribe to newsletter" on public.newsletter_signups;
create policy "Anyone can subscribe to newsletter" on public.newsletter_signups
  for insert to anon, authenticated with check (length(email) between 5 and 320);
