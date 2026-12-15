import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

export const config = { api: { bodyParser: false } };
async function rawBody(req) { const chunks=[]; for await (const chunk of req) chunks.push(Buffer.from(chunk)); return Buffer.concat(chunks); }
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let event;
  try { event = stripe.webhooks.constructEvent(await rawBody(req), req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET); }
  catch (e) { return res.status(400).send(`Webhook signature error: ${e.message}`); }
  const relevant = ['checkout.session.completed','customer.subscription.updated','customer.subscription.deleted'];
  if (!relevant.includes(event.type)) return res.status(200).json({ received: true });
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession:false, autoRefreshToken:false } });
  try {
    let sub, userId;
    if (event.type === 'checkout.session.completed') {
      const session=event.data.object; userId=session.metadata?.supabase_user_id || session.client_reference_id;
      if (!userId || !session.subscription) return res.status(200).json({ received:true });
      sub=await stripe.subscriptions.retrieve(session.subscription);
    } else { sub=event.data.object; userId=sub.metadata?.supabase_user_id; }
    if (!userId) return res.status(200).json({ received:true });
    const active=['active','trialing'].includes(sub.status);
    const { error }=await admin.from('subscriptions').upsert({ user_id:userId, stripe_customer_id:String(sub.customer), stripe_subscription_id:sub.id, status:sub.status, current_period_end:new Date(sub.current_period_end*1000).toISOString(), updated_at:new Date().toISOString() },{onConflict:'user_id'});
    if (error) throw error;
    if (!active && event.type==='customer.subscription.deleted') await admin.from('subscriptions').update({status:sub.status,updated_at:new Date().toISOString()}).eq('user_id',userId);
  } catch (e) { console.error('Webhook sync error:',e.message); return res.status(500).json({error:'Subscription update failed'}); }
  return res.status(200).json({received:true});
}
