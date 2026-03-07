import { Router } from 'express';
import crypto from 'crypto';
import { getHouseholdById } from '../db/households.js';
import { getMembersByHousehold } from '../db/members.js';
import { getUpcomingEvents, getThisMonthsEvents } from '../db/calendar.js';
import { getShoppingList, addShoppingItem, markItemBought, clearCompletedItems } from '../db/shopping.js';
import { getBillsByHousehold, getUpcomingBills, markBillPaid } from '../db/bills.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import express from 'express';

const __dirname = dirname(fileURLToPath(import.meta.url));
const router = Router();

// Serve static Mini App files
router.use('/app', express.static(join(__dirname, 'public')));

// Redirect /app to index.html for SPA
router.get('/app', (req, res) => {
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

/**
 * Validate Telegram Mini App initData hash.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
function validateTelegramInitData(initData) {
  if (!initData) return false;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return false;

  params.delete('hash');
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  return expectedHash === hash;
}

/**
 * Mini App auth middleware.
 * Validates Telegram initData from Authorization header.
 */
function miniAppAuth(req, res, next) {
  // In development, skip auth
  if (process.env.NODE_ENV === 'development') {
    req.householdId = req.query.householdId || req.params.householdId || req.params.id;
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('tma ')) {
    return res.status(401).json({ error: 'Unauthorised' });
  }

  const initData = authHeader.slice(4);
  if (!validateTelegramInitData(initData)) {
    return res.status(401).json({ error: 'Invalid Telegram auth' });
  }

  // Parse user from initData
  const params = new URLSearchParams(initData);
  const userStr = params.get('user');
  if (userStr) {
    try {
      req.telegramUser = JSON.parse(userStr);
    } catch {}
  }

  next();
}

// ─── API Routes ────────────────────────────────────────────────────────────────

/**
 * GET /api/household/:id/overview
 * Returns events, shopping, bills, members for the dashboard.
 */
router.get('/api/household/:id/overview', miniAppAuth, async (req, res) => {
  try {
    const householdId = req.params.id;
    const [household, members, events, shopping, bills] = await Promise.all([
      getHouseholdById(householdId),
      getMembersByHousehold(householdId),
      getUpcomingEvents(householdId, 7),
      getShoppingList(householdId),
      getUpcomingBills(householdId, 14),
    ]);

    if (!household) return res.status(404).json({ error: 'Household not found' });

    res.json({
      household,
      members,
      events: events.slice(0, 3),
      shoppingCount: shopping.length,
      nextBill: bills[0] || null,
    });
  } catch (err) {
    console.error('[MiniApp] Overview error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * GET /api/shopping/:householdId
 */
router.get('/api/shopping/:householdId', miniAppAuth, async (req, res) => {
  try {
    const items = await getShoppingList(req.params.householdId);
    res.json({ items });
  } catch (err) {
    console.error('[MiniApp] Shopping error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /api/shopping/add
 */
router.post('/api/shopping/add', miniAppAuth, express.json(), async (req, res) => {
  try {
    const { householdId, item, quantity, category } = req.body;
    if (!householdId || !item) return res.status(400).json({ error: 'householdId and item required' });
    const newItem = await addShoppingItem({ householdId, item, quantity, category });
    res.json({ item: newItem });
  } catch (err) {
    console.error('[MiniApp] Add shopping error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /api/shopping/bought/:id
 */
router.post('/api/shopping/bought/:id', miniAppAuth, async (req, res) => {
  try {
    const item = await markItemBought(req.params.id);
    res.json({ item });
  } catch (err) {
    console.error('[MiniApp] Mark bought error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * GET /api/calendar/:householdId
 */
router.get('/api/calendar/:householdId', miniAppAuth, async (req, res) => {
  try {
    const events = await getThisMonthsEvents(req.params.householdId);
    res.json({ events });
  } catch (err) {
    console.error('[MiniApp] Calendar error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * GET /api/bills/:householdId
 */
router.get('/api/bills/:householdId', miniAppAuth, async (req, res) => {
  try {
    const bills = await getBillsByHousehold(req.params.householdId);
    res.json({ bills });
  } catch (err) {
    console.error('[MiniApp] Bills error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /api/bills/paid/:id
 */
router.post('/api/bills/paid/:id', miniAppAuth, async (req, res) => {
  try {
    const bill = await markBillPaid(req.params.id);
    res.json({ bill });
  } catch (err) {
    console.error('[MiniApp] Mark bill paid error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
