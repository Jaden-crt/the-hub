import { createClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const config = { api: { bodyParser: false } };

async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function equalHex(a, b) {
  if (!/^[a-f0-9]+$/i.test(a || '') || !/^[a-f0-9]+$/i.test(b || '') || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function validSignature(req, body) {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET || process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return false;
  const signature = req.headers['paystack-signature'];
  if (signature) {
    const parts = Object.fromEntries(String(signature).split(',').map(part => part.trim().split('=')));
    const timestamp = Number(parts.t);
    if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
    const expected = createHmac('sha512', secret).update(`${parts.t}.${body.toString('utf8')}`).digest('hex');
    return equalHex(expected, parts.v1);
  }
  const oldSignature = req.headers['x-paystack-signature'];
  if (!oldSignature) return false;
  const expected = createHmac('sha512', process.env.PAYSTACK_SECRET_KEY || secret).update(body).digest('hex');
  return equalHex(expected, String(oldSignature));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const body = await rawBody(req);
  if (!validSignature(req, body)) return res.status(401).send('Invalid webhook signature');
  let event;
  try { event = JSON.parse(body.toString('utf8')); }
  catch { return res.status(400).send('Invalid JSON'); }

  const supported = ['charge.success', 'subscription.create', 'subscription.disable', 'subscription.not_renew', 'invoice.payment_failed', 'invoice.update'];
  if (!supported.includes(event.event)) return res.status(200).json({ received: true });
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const data = event.data || {};

  try {
    const customerCode = data.customer?.customer_code || data.customer_code;
    const customerEmail = data.customer?.email;
    let userId = data.metadata?.supabase_user_id;
    let row = null;
    if (customerCode) {
      const found = await admin.from('subscriptions').select('user_id').eq('paystack_customer_code', customerCode).maybeSingle();
      if (found.error) throw found.error;
      row = found.data;
      userId ||= row?.user_id;
    }

    // Initial successful checkout includes the authenticated app user in transaction metadata.
    if (event.event === 'charge.success' && userId && customerCode) {
      const planName = data.metadata?.hub_plan;
      const periodEnd = data.subscription?.next_payment_date || data.next_payment_date || new Date(Date.now() + (planName === 'annual' ? 365 : 31) * 86400000).toISOString();
      const { error } = await admin.from('subscriptions').upsert({
        user_id: userId,
        paystack_customer_code: customerCode,
        paystack_subscription_code: data.subscription?.subscription_code || data.subscription_code || null,
        paystack_plan_code: data.plan?.plan_code || data.plan || null,
        status: 'active',
        ...(periodEnd ? { current_period_end: periodEnd } : {}),
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });
      if (error) throw error;
      return res.status(200).json({ received: true });
    }

    if (!userId && customerEmail) {
      // The callback normally records this mapping first. Unknown subscription events are safely ignored.
      const lookup = await admin.from('subscriptions').select('user_id').eq('paystack_customer_code', customerCode || '').maybeSingle();
      if (lookup.error) throw lookup.error;
      userId = lookup.data?.user_id;
    }
    if (!userId) return res.status(200).json({ received: true });

    const subscription = data.subscription || data;
    const code = subscription.subscription_code || data.subscription_code || null;
    const periodEnd = subscription.next_payment_date || data.next_payment_date || data.period_end || null;
    let status = subscription.status || data.status;
    if (event.event === 'subscription.create') status = 'active';
    if (event.event === 'subscription.disable') status = 'cancelled';
    if (event.event === 'subscription.not_renew') status = 'non-renewing';
    if (event.event === 'invoice.payment_failed') status = 'attention';
    if (event.event === 'invoice.update' && status) status = String(status).toLowerCase();

    const update = { user_id: userId, updated_at: new Date().toISOString() };
    if (customerCode) update.paystack_customer_code = customerCode;
    if (code) update.paystack_subscription_code = code;
    if (subscription.plan?.plan_code || data.plan?.plan_code) update.paystack_plan_code = subscription.plan?.plan_code || data.plan.plan_code;
    if (status) update.status = status;
    if (periodEnd) update.current_period_end = periodEnd;
    const { error } = await admin.from('subscriptions').upsert(update, { onConflict: 'user_id' });
    if (error) throw error;
  } catch (e) {
    console.error('Paystack webhook sync error:', e.message);
    return res.status(500).json({ error: 'Subscription update failed' });
  }
  return res.status(200).json({ received: true });
}
