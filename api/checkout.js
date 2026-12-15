import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sign in first.' });
    const auth = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
    const { data: { user }, error } = await auth.auth.getUser(token);
    if (error || !user) return res.status(401).json({ error: 'Your session expired. Sign in again.' });
    const plan = req.body?.plan;
    const price = plan === 'monthly' ? process.env.STRIPE_PRICE_MONTHLY : plan === 'annual' ? process.env.STRIPE_PRICE_ANNUAL : null;
    if (!price) return res.status(400).json({ error: 'Choose a valid subscription plan.' });
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription', line_items: [{ price, quantity: 1 }], customer_email: user.email,
      client_reference_id: user.id, metadata: { supabase_user_id: user.id },
      subscription_data: { metadata: { supabase_user_id: user.id } },
      success_url: `${process.env.SITE_URL}/?subscription=success`,
      cancel_url: `${process.env.SITE_URL}/?subscription=cancelled`
    });
    return res.status(200).json({ url: session.url });
  } catch (e) { console.error('Checkout error:', e.message); return res.status(500).json({ error: 'Could not start checkout.' }); }
}
