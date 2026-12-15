import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const PAYSTACK = 'https://api.paystack.co';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sign in first.' });
    const auth = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
    const { data: { user }, error } = await auth.auth.getUser(token);
    if (error || !user?.email) return res.status(401).json({ error: 'Your session expired. Sign in again.' });

    const plan = req.body?.plan;
    const planCode = plan === 'monthly' ? process.env.PAYSTACK_PLAN_MONTHLY : plan === 'annual' ? process.env.PAYSTACK_PLAN_ANNUAL : null;
    if (!planCode) return res.status(503).json({ error: 'Membership plans are not configured yet.' });
    if (!process.env.PAYSTACK_SECRET_KEY || !process.env.SITE_URL) throw new Error('Missing Paystack configuration');

    const reference = `hub-${randomUUID()}`;
    const response = await fetch(`${PAYSTACK}/transaction/initialize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: user.email,
        plan: planCode,
        reference,
        callback_url: `${process.env.SITE_URL}/api/payment-callback`,
        metadata: { supabase_user_id: user.id, hub_plan: plan }
      })
    });
    const result = await response.json();
    if (!response.ok || !result.status || !result.data?.authorization_url) {
      console.error('Paystack initialize failed:', result.message || response.status);
      return res.status(502).json({ error: 'Paystack could not start checkout. Check your plan and account settings.' });
    }
    return res.status(200).json({ url: result.data.authorization_url });
  } catch (e) {
    console.error('Checkout error:', e.message);
    return res.status(500).json({ error: 'Could not start checkout.' });
  }
}
