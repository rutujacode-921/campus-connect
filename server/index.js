// ─────────────────────────────────────────────────────────
// Campus Connect – Express Payment Server
// Handles Razorpay order creation & payment verification
// ─────────────────────────────────────────────────────────
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

// ── Razorpay instance (only if keys are provided) ────────
let razorpay = null;
if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  const Razorpay = require('razorpay');
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  console.log('✅ Razorpay initialized in TEST mode');
} else {
  console.log('⚠️  Razorpay keys not found – mock payment mode active');
}

// ── Health check ─────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', razorpay: !!razorpay });
});

// ── Create Razorpay Order ────────────────────────────────
// POST /api/create-order  { amount (in INR), eventId, userId }
app.post('/api/create-order', async (req, res) => {
  try {
    const { amount, eventId, userId, quantity } = req.body;

    if (!amount || !eventId || !userId) {
      return res.status(400).json({ error: 'amount, eventId, and userId are required' });
    }

    // If Razorpay is not configured, return a mock order
    if (!razorpay) {
      const mockOrderId = 'mock_order_' + Date.now();
      return res.json({
        orderId: mockOrderId,
        amount: amount * 100, // paise
        currency: 'INR',
        mock: true,
      });
    }

    // Create a real Razorpay order (amount in paise)
    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: 'INR',
      receipt: `evt_${eventId}_${userId}_${Date.now()}`,
      notes: { eventId, userId, quantity: String(quantity || 1) },
    });

    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      mock: false,
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// ── Verify Razorpay Payment ──────────────────────────────
// POST /api/verify-payment  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
app.post('/api/verify-payment', (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, mock } = req.body;

    // Mock verification
    if (mock) {
      return res.json({ verified: true, mock: true });
    }

    if (!razorpay) {
      return res.status(400).json({ error: 'Razorpay not configured' });
    }

    // HMAC SHA256 signature verification
    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (expectedSignature === razorpay_signature) {
      res.json({ verified: true });
    } else {
      res.status(400).json({ verified: false, error: 'Invalid signature' });
    }
  } catch (err) {
    console.error('Verify payment error:', err);
    res.status(500).json({ error: 'Verification failed' });
  }
});

// ── Start server ─────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Campus Connect server running on port ${PORT}`);
});

