# THE HUB — Vercel, Supabase Auth, and Stripe

This is a Vercel-ready static site plus serverless API. The page uses Supabase email/password sign-up and sign-in, stores newsletter signups in Supabase, opens a Stripe subscription Checkout session, and checks paid access server-side. It is not live-connected until you finish the dashboard configuration below.

## 1. Set up the database

In Supabase, open **SQL Editor → New query**. Paste `supabase/schema.sql` and click **Run**. The schema protects membership records so only server-side code can access them.

## 2. Configure Supabase Auth

In Supabase **Authentication → URL Configuration**, add your Vercel site URL to the allowed redirect URLs (for example `https://your-project.vercel.app/**`). Keep email confirmation enabled.

## 3. Configure Stripe (adult account holder required)

Use Stripe test mode first. Create monthly and annual recurring prices matching €6/month and €49/year. Add a webhook endpoint `https://YOUR-SITE/api/webhook` for `checkout.session.completed`, `customer.subscription.updated`, and `customer.subscription.deleted`. Copy the two price IDs and webhook signing secret.

The site owner is under 18, so a parent/guardian must own and manage the Stripe account and any payment activity.

## 4. Add Vercel environment variables

In Vercel **Project → Settings → Environment Variables**, add these for Preview and Production using Supabase **Project URL**, **publishable/anon key**, and **service_role/secret key**, plus Stripe values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (secret; server only)
- `STRIPE_SECRET_KEY` (secret; server only)
- `STRIPE_WEBHOOK_SECRET` (secret; server only)
- `STRIPE_PRICE_MONTHLY`
- `STRIPE_PRICE_ANNUAL`
- `SITE_URL` (your full `https://...vercel.app` address)

Never place service role, Stripe secret, or webhook keys in HTML or GitHub. After setting variables, redeploy in Vercel.

## API

- `GET /api/config`: public Supabase URL and publishable key only.
- `POST /api/checkout`: requires a Supabase access token and `{ "plan": "monthly" | "annual" }`.
- `POST /api/webhook`: verifies Stripe signatures and updates subscription records.
- `GET /api/membership`: server checks the authenticated user's subscription.

## Notes

Saved stories and cookie preferences remain in the reader's browser. Newsletter email addresses are stored in Supabase. Add your privacy/contact/terms pages before opening the site to the public.
