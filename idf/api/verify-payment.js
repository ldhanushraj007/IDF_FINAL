import crypto from 'node:crypto';

/**
 * POST /api/verify-payment
 * Verifies Razorpay Standard Checkout payment signature using HMAC-SHA256:
 * HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keySecret) {
    return res.status(500).json({
      error: 'RAZORPAY_KEY_SECRET is not configured on the server.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const orderId = body.razorpay_order_id || body.orderId;
    const paymentId = body.razorpay_payment_id || body.paymentId;
    const signature = body.razorpay_signature || body.signature;

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({
        ok: false,
        verified: false,
        error: 'Missing required fields: razorpay_order_id, razorpay_payment_id, razorpay_signature.',
      });
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const receivedBuf = Buffer.from(String(signature), 'utf8');

    const isValid =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isValid) {
      return res.status(400).json({
        ok: false,
        verified: false,
        error: 'Payment signature verification failed.',
      });
    }

    return res.status(200).json({
      ok: true,
      verified: true,
      order_id: orderId,
      payment_id: paymentId,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      verified: false,
      error: err?.message || 'Internal server error while verifying payment.',
    });
  }
}
