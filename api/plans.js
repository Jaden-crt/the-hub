export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.PAYSTACK_SECRET_KEY) return res.status(200).json({ configured: false, plans: {} });
  const entries = [['monthly', process.env.PAYSTACK_PLAN_MONTHLY], ['annual', process.env.PAYSTACK_PLAN_ANNUAL]];
  const plans = {};
  try {
    for (const [key, code] of entries) {
      if (!code) continue;
      const response = await fetch(`https://api.paystack.co/plan/${encodeURIComponent(code)}`, {
        headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
      });
      const result = await response.json();
      if (response.ok && result.status && result.data) {
        plans[key] = { amount: result.data.amount, currency: result.data.currency, interval: result.data.interval };
      }
    }
    return res.status(200).json({ configured: Object.keys(plans).length > 0, plans });
  } catch (e) {
    console.error('Paystack plans lookup failed:', e.message);
    return res.status(502).json({ configured: false, plans: {} });
  }
}
