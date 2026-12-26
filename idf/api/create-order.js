/**
 * POST /api/create-order
 * Creates a Razorpay order server-side via https://api.razorpay.com/v1/orders.
 * Requires env vars: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return res.status(500).json({
      error: 'Razorpay credentials are not configured on the server.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const amount = Math.round(Number(body.amount));
    const currency = String(body.currency || 'INR').toUpperCase();
    const receipt = String(body.receipt || `rcpt_${Date.now()}`).slice(0, 40);

    if (!Number.isFinite(amount) || amount < 100) {
      return res.status(400).json({
        error: 'Invalid amount. Minimum order amount is 100 paise (₹1.00).',
      });
    }

    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

    const razorpayRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({
        amount,
        currency,
        receipt,
      }),
    });

    const data = await razorpayRes.json().catch(() => ({}));

    if (razorpayRes.status === 401) {
      return res.status(401).json({
        error: data?.error?.description || 'Razorpay authentication failed.',
      });
    }

    if (!razorpayRes.ok || !data?.id) {
      return res.status(500).json({
        error: data?.error?.description || 'Failed to create Razorpay order.',
      });
    }

    return res.status(200).json({
      order_id: data.id,
      amount: data.amount,
      currency: data.currency,
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Internal server error while creating Razorpay order.',
    });
  }
}
