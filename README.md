# THE HUB

THE HUB is a free news website with story browsing, saved stories, email accounts and newsletter signups. No payment account or paid membership is required.

## Setup

1. Create a Supabase project and run `supabase/schema.sql` in its SQL Editor for newsletter signups.
2. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the Vercel project settings using your Supabase project URL and publishable or anon key.
3. Connect the repository to Vercel and deploy. Configure the deployed site URL in Supabase Auth settings for email confirmation redirects.

Stories are sample content in `index.html`. Newsletter signup stores addresses in Supabase. A newsletter delivery service is needed to send emails.
