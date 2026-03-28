require('dotenv').config();

const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const VERIFY_SIGNATURE = process.env.VERIFY_SIGNATURE === 'true';
const LINE_CHANNEL_SECRET = process.env.LINE_CHANNEL_SECRET || '';

// In-memory store
const events = [];

app.use(express.static(path.join(__dirname, 'public')));

// Raw body needed for signature verification
app.use('/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());

function verifySignature(body, signature) {
  if (!LINE_CHANNEL_SECRET) {
    console.warn('LINE_CHANNEL_SECRET not set, skipping verification');
    return true;
  }
  const hash = crypto
    .createHmac('sha256', LINE_CHANNEL_SECRET)
    .update(body)
    .digest('base64');
  return hash === signature;
}

app.post('/webhook', (req, res) => {
  const signature = req.headers['x-line-signature'];

  if (VERIFY_SIGNATURE) {
    if (!signature || !verifySignature(req.body, signature)) {
      console.warn('Invalid signature');
      return res.status(401).json({ error: 'Invalid signature' });
    }
  }

  let body;
  try {
    body = JSON.parse(req.body.toString());
  } catch (e) {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  const lineEvents = body.events || [];

  for (const event of lineEvents) {
    const source = event.source || {};
    const entry = {
      eventType: event.type || 'unknown',
      sourceType: source.type || 'unknown',
      roomId: source.roomId || null,
      groupId: source.groupId || null,
      userId: source.userId || null,
      timestamp: new Date().toISOString(),
    };
    events.unshift(entry); // newest first
    console.log('[LINE event]', JSON.stringify(entry));
  }

  res.json({ message: 'OK' });
});

app.get('/api/events', (req, res) => {
  res.json(events);
});

app.delete('/api/events', (req, res) => {
  events.length = 0;
  res.json({ message: 'Cleared' });
});

app.listen(PORT, () => {
  console.log(`LINE Room ID app running on http://localhost:${PORT}`);
  console.log(`Webhook endpoint: POST http://localhost:${PORT}/webhook`);
  console.log(`Signature verification: ${VERIFY_SIGNATURE ? 'ENABLED' : 'disabled'}`);
});
