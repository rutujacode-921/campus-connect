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

// ── "Add Members" invitation SMS ─────────────────────────
// POST /api/send-invite  { inviteId }
//
// The client sends ONLY the invite ID, never a phone number or text, so
// this endpoint can't be abused as an open SMS relay. The server reads the
// invite from Firestore (invites are readable by ID; the ID is a random
// token), builds the message itself, and texts the invited phone number.
// Sends are rate limited per invite and per inviter.
const ROLE_LABELS = { student: 'Student', faculty: 'Faculty / Staff', hod: 'HOD', principal: 'Principal' };
const SMS_PER_INVITE_COOLDOWN_MS = 2 * 60 * 1000;      // 1 send per invite every 2 min
const SMS_PER_INVITER_DAILY_LIMIT = 50;                 // per inviter per 24h
const lastSendByInvite = new Map();
const sendsByInviter = new Map();                       // inviterId -> [timestamps]

const twilioConfigured = !!(
  process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER
);
console.log(twilioConfigured
  ? '✅ Twilio SMS configured for invitations'
  : '⚠️  Twilio keys not found – invitation SMS disabled (inviters can share the link manually)');

// Unwrap Firestore REST "fields" into a plain object (strings only needed here)
function fromFirestoreFields(fields = {}) {
  const out = {};
  for (const [key, val] of Object.entries(fields)) {
    out[key] = val.stringValue ?? val.integerValue ?? val.booleanValue ?? null;
  }
  return out;
}

async function fetchInvite(inviteId) {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/invites/${encodeURIComponent(inviteId)}`;
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore responded ${res.status}`);
  const docJson = await res.json();
  return fromFirestoreFields(docJson.fields);
}

app.post('/api/send-invite', async (req, res) => {
  try {
    const { inviteId } = req.body || {};
    if (typeof inviteId !== 'string' || !/^[a-f0-9]{16,64}$/.test(inviteId)) {
      return res.status(400).json({ sent: false, error: 'Invalid invite ID' });
    }
    if (!twilioConfigured) {
      return res.status(503).json({ sent: false, error: 'SMS is not configured on the server.' });
    }
    if (!process.env.FIREBASE_PROJECT_ID) {
      return res.status(503).json({ sent: false, error: 'FIREBASE_PROJECT_ID is not set on the server.' });
    }

    const now = Date.now();
    if (now - (lastSendByInvite.get(inviteId) || 0) < SMS_PER_INVITE_COOLDOWN_MS) {
      return res.status(429).json({ sent: false, error: 'Please wait a couple of minutes before resending.' });
    }

    const invite = await fetchInvite(inviteId);
    if (!invite) return res.status(404).json({ sent: false, error: 'Invitation not found' });
    if (invite.status !== 'pending') {
      return res.status(409).json({ sent: false, error: 'Invitation is no longer pending' });
    }

    const recent = (sendsByInviter.get(invite.invitedBy) || []).filter((t) => now - t < 24 * 3600 * 1000);
    if (recent.length >= SMS_PER_INVITER_DAILY_LIMIT) {
      return res.status(429).json({ sent: false, error: 'Daily SMS limit reached. Share the link manually.' });
    }

    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const link = `${clientUrl}/join/${inviteId}`;
    const body = `${invite.inviterName} added you to their Campus Connect community as ${ROLE_LABELS[invite.role] || invite.role}. Click here to join: ${link}`;

    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const twilioRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: invite.phone, From: process.env.TWILIO_FROM_NUMBER, Body: body }),
    });

    if (!twilioRes.ok) {
      const errJson = await twilioRes.json().catch(() => ({}));
      console.error('Twilio error:', errJson);
      return res.status(502).json({ sent: false, error: errJson.message || 'SMS provider rejected the message' });
    }

    lastSendByInvite.set(inviteId, now);
    sendsByInviter.set(invite.invitedBy, [...recent, now]);
    res.json({ sent: true });
  } catch (err) {
    console.error('Send invite error:', err);
    res.status(500).json({ sent: false, error: 'Failed to send invitation SMS' });
  }
});

// ── Start server ─────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Campus Connect server running on port ${PORT}`);
});

