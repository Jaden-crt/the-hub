import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  const reference = String(req.query?.reference || '');
  if (!reference || !process.env.PAYSTACK_SECRET_KEY) return res.redirect(302, '/?subscription=failed');
  try {
    const verify = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
    });
    const result = await verify.json();
    const tx = result.data;
    if (!verify.ok || !result.status || tx?.status !== 'success') return res.redirect(302, '/?subscription=failed');

    const userId = tx.metadata?.supabase_user_id;
    const customerCode = tx.customer?.customer_code;
    const subscriptionCode = tx.subscription?.subscription_code || tx.subscription_code || null;
    if (!userId || !customerCode) return res.redirect(302, '/?subscription=received');

    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const planCode = tx.plan?.plan_code || tx.plan || null;
    const plan = tx.metadata?.hub_plan || (planCode === process.env.PAYSTACK_PLAN_ANNUAL ? 'annual' : 'monthly');
    const periodEnd = tx.subscription?.next_payment_date || new Date(Date.now() + (plan === 'annual' ? 365 : 31) * 86400000).toISOString();
    const { error } = await admin.from('subscriptions').upsert({
      user_id: userId,
      paystack_customer_code: customerCode,
      paystack_subscription_code: subscriptionCode,
      paystack_plan_code: planCode,
      status: 'active',
      current_period_end: periodEnd,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' });
    if (error) throw error;
    return res.redirect(302, '/?subscription=success');
  } catch (e) {
    console.error('Payment callback error:', e.message);
    return res.redirect(302, '/?subscription=received');
  }
}
