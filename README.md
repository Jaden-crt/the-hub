# THE HUB — Paystack, Vercel, and Supabase

THE HUB is a Vercel-ready news site with Supabase email sign-up, a membership paywall, and Paystack hosted checkout. Payment card data is entered on Paystack's checkout page; the site never handles card numbers. Subscription plan prices and currency come from the plans configured in Paystack.

## 1. Supabase database

Open **SQL Editor → New query** in the Supabase project and run `supabase/schema.sql`. This is safe for the prior Stripe schema: it keeps old Stripe columns but makes them optional and adds Paystack fields. Subscription records remain server-only under row-level security.

## 2. Paystack account and plans

A parent/guardian should own and complete the Paystack business account, identity checks, bank/payout setup, agreements, and payment settings. Do not put bank details or secret keys in this repository. Start in Paystack test mode.

Create two recurring plans in the Paystack Dashboard: one monthly and one annual. Choose the amount and currency for the account (Nigerian businesses can use eligible NGN or USD plans). Copy each plan code. Paystack subscription billing supports cards in its markets and Nigerian direct debit; ordinary bank transfer/USSD payments may not support recurring automatic billing.

To take international cards, the account holder must request/obtain approval for international payments in the Paystack Dashboard. Eligible Nigerian businesses can charge NGN or USD; customer banks handle converting their card currency. Availability, approval, fees, settlement currency, and supported payment methods are controlled by Paystack and the bank/card issuer, so THE HUB cannot promise every country or payment will work. See Paystack's [international payment eligibility](https://support.paystack.com/en/articles/2127682) and [international payments setup](https://support.paystack.com/en/articles/2130690).

In Paystack Dashboard, add this webhook URL:

`https://YOUR-SITE.vercel.app/api/webhook`

Enable subscription and transaction events, especially `charge.success`, `subscription.create`, `subscription.disable`, `subscription.not_renew`, `invoice.payment_failed`, and `invoice.update`. If Paystack provides a separate webhook signing secret, set it as `PAYSTACK_WEBHOOK_SECRET`; otherwise the integration can verify the legacy signature with `PAYSTACK_SECRET_KEY`.

## 3. Vercel environment variables

In **Vercel → Project → Settings → Environment Variables**, add these values for Production (and Preview if desired):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — secret; server only
- `PAYSTACK_SECRET_KEY` — use the test secret while testing; server only
- `PAYSTACK_WEBHOOK_SECRET` — if shown by Paystack; server only
- `PAYSTACK_PLAN_MONTHLY` — Paystack monthly plan code
- `PAYSTACK_PLAN_ANNUAL` — Paystack annual plan code
- `SITE_URL` — your deployed site origin, e.g. `https://thehubnews.vercel.app`

Never put Supabase service role, Paystack secret, or webhook keys in HTML or GitHub. After changing environment variables, redeploy. When ready for real payments, the adult account holder switches to Paystack live mode, creates/copies live plans and keys, configures the live webhook, and adds the live values in Vercel.

## 4. Deploy

Commit and push the project to the GitHub repository connected to Vercel. Vercel will deploy the latest commit. Run through a test payment first, including a successful checkout and a failed/cancelled attempt.

## API routes

- `GET /api/config`: public Supabase browser configuration only.
- `GET /api/plans`: returns safe plan amount/currency/interval information from configured Paystack plan codes.
- `POST /api/checkout`: requires a Supabase bearer token and `{ "plan": "monthly" | "annual" }`; initializes Paystack hosted checkout.
- `GET /api/payment-callback`: verifies the transaction with Paystack before granting membership.
- `POST /api/webhook`: verifies Paystack's signature and syncs subscription changes.
- `GET /api/membership`: checks the authenticated user's membership on the server.

## Demo content

The front page's sample stories and newsletter form are demo content. Review and replace them with original reporting and a production newsletter delivery service before announcing the site.
