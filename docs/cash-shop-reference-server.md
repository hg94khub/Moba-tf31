# Cash Shop Reference Server (Express + ws)

ศึกป้อมปราการ FPS already ships with a working full-stack server in `server.ts` and `server/cashStore.ts`.
Below is a minimal standalone Node.js (Express + `ws`) reference snippet you can deploy separately and point the client at via `VITE_CASH_API_URL` and `VITE_CASH_WS_URL`.

## Environment Variables (`.env`)

```bash
PORT=8787
ADMIN_USER=admin
# Generate a salted scrypt hash (never store plaintext passwords):
# node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log('scrypt$'+s+'$'+c.scryptSync(process.argv[1],s,64,{N:16384,r:8,p:1}).toString('hex'))" "your-strong-password"
ADMIN_PASSWORD_HASH=scrypt$<saltHex>$<derivedHex>
CASH_ALLOWED_ORIGIN=http://localhost:3000
```

On the frontend client:

```bash
VITE_CASH_API_URL=http://localhost:8787
VITE_CASH_WS_URL=ws://localhost:8787
```

## Required Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/requests` | Public | Create a `pending` top-up request (server determines coupon amount from allowlisted `packId`) |
| `POST` | `/api/shop/purchase` | Public | Spend server-side coupons to unlock a skin and record purchase history |
| `POST` | `/api/admin/login` | Public | Verify `ADMIN_USER` + `ADMIN_PASSWORD_HASH` via `scrypt` + `timingSafeEqual`; sets `HttpOnly` cookie and returns short-lived session token |
| `GET` | `/api/admin/requests` | Admin | Return all requests, skin purchases, and player balances |
| `POST` | `/api/admin/requests/:id/decide` | Admin | Approve (`+coupons`) or reject a `pending` request and broadcast via WebSocket |
| `POST` | `/api/admin/refund` | Admin | Refund an `approved` top-up request or `completed` skin purchase and broadcast via WebSocket |

## Minimal Standalone Reference Snippet

```js
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

const app = express();
app.use(express.json({ limit: '64kb' }));

const PACKS = {
  pack_100: { coupons: 100, bonus: 0, priceTHB: 35 },
  pack_300: { coupons: 300, bonus: 40, priceTHB: 99 },
  pack_600: { coupons: 600, bonus: 120, priceTHB: 189 },
  pack_1200: { coupons: 1200, bonus: 300, priceTHB: 349 },
};

const sessions = new Map(); // token -> { username, expiresAt }
const requests = [];
const balances = new Map(); // playerId -> number

function verifyScrypt(password, stored) {
  const [algo, salt, hex] = String(stored || '').split('$');
  if (algo !== 'scrypt' || !salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, hex.length / 2, { N: 16384, r: 8, p: 1 });
  const expected = Buffer.from(hex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function getToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const match = String(req.headers.cookie || '').match(/moba_admin_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function requireAdmin(req, res, next) {
  const session = sessions.get(getToken(req));
  if (!session || Date.now() > session.expiresAt) return res.status(401).json({ error: 'Unauthorized' });
  req.admin = session;
  next();
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/cash' });

function broadcast(event, playerId) {
  const payload = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState !== WebSocket.OPEN) continue;
    if (client.isAdmin || (playerId && client.playerId === playerId)) client.send(payload);
  }
}

app.post('/api/requests', (req, res) => {
  const { playerId, packId, paymentRef } = req.body || {};
  const pack = PACKS[packId];
  if (!playerId || !pack) return res.status(400).json({ error: 'Invalid request' });
  const item = {
    id: `req_${crypto.randomUUID().slice(0, 12)}`,
    playerId,
    packId,
    totalCoupons: pack.coupons + pack.bonus,
    paymentRef: String(paymentRef || '').slice(0, 64),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  requests.unshift(item);
  broadcast({ type: 'request:created', request: item }, playerId);
  res.status(201).json({ request: item });
});

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username !== process.env.ADMIN_USER || !verifyScrypt(password, process.env.ADMIN_PASSWORD_HASH)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + 2 * 60 * 60 * 1000;
  sessions.set(token, { username, expiresAt });
  res.setHeader(
    'Set-Cookie',
    `moba_admin_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=7200`
  );
  res.json({ username, expiresAt, token });
});

app.get('/api/admin/requests', requireAdmin, (_req, res) => {
  res.json({ requests, balances: Object.fromEntries(balances) });
});

app.post('/api/admin/requests/:id/decide', requireAdmin, (req, res) => {
  const item = requests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  if (item.status !== 'pending') return res.status(409).json({ error: 'Already decided' });
  const { decision, note } = req.body || {};
  if (decision !== 'approve' && decision !== 'reject') return res.status(400).json({ error: 'Invalid decision' });
  item.status = decision === 'approve' ? 'approved' : 'rejected';
  item.adminNote = String(note || '').slice(0, 200);
  if (decision === 'approve') {
    balances.set(item.playerId, (balances.get(item.playerId) || 0) + item.totalCoupons);
  }
  broadcast({ type: 'request:updated', request: item }, item.playerId);
  res.json({ request: item, balance: balances.get(item.playerId) || 0 });
});

app.post('/api/admin/refund', requireAdmin, (req, res) => {
  const { requestId, note } = req.body || {};
  const item = requests.find((r) => r.id === requestId);
  if (!item || item.status !== 'approved') return res.status(409).json({ error: 'Cannot refund' });
  const current = balances.get(item.playerId) || 0;
  balances.set(item.playerId, Math.max(0, current - item.totalCoupons));
  item.status = 'refunded';
  item.adminNote = String(note || '').slice(0, 200);
  broadcast({ type: 'request:updated', request: item }, item.playerId);
  res.json({ request: item, balance: balances.get(item.playerId) || 0 });
});

server.listen(Number(process.env.PORT || 8787));
```
