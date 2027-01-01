import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { WebSocketServer, WebSocket } from 'ws';
import { db } from './db.ts';
import { openApiSpec } from './openapi.ts';
import { translateRuToKz } from './translator.ts';
import { getVapidPublicKey, sendWebPushToUser } from './webPush.ts';

const PORT = Number(process.env.PORT || 4000);
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

const ALLOWED_ORIGINS = new Set([
  'https://myqala.kz',
  'https://www.myqala.kz',
  'https://qala-super-app.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (
        ALLOWED_ORIGINS.has(origin) ||
        /^https:\/\/qala-super-app[a-z0-9-]*\.vercel\.app$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use((_req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self)');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

app.use(express.json({ limit: '2mb' }));

// In-memory Rate Limiter
function createRateLimiter(opts: { windowMs: number; max: number; message: string }) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: () => void) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const cur = hits.get(ip);
    if (!cur || cur.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + opts.windowMs });
      if (hits.size > 5000) {
        for (const [k, v] of hits.entries()) {
          if (v.resetAt <= now) hits.delete(k);
        }
      }
      next();
      return;
    }
    if (cur.count >= opts.max) {
      res.status(429).json({ error: opts.message });
      return;
    }
    cur.count += 1;
    next();
  };
}

const globalReadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 1500,
  message: 'Слишком много запросов. Подождите минуту.',
});
const globalWriteLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 180,
  message: 'Слишком много запросов. Подождите минуту.',
});
const otpLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: 'Слишком много запросов кода. Повторите через 10 минут.',
});
const orderLeadLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 12,
  message: 'Слишком много отправок. Подождите пару минут.',
});
const staffAuthLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Слишком много попыток входа. Повторите через 15 минут.',
});

app.use('/api/v1', (req: Request, res: Response, next: () => void) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    globalReadLimiter(req, res, next);
  } else {
    globalWriteLimiter(req, res, next);
  }
});
app.use('/api/v1/auth/send-otp', otpLimiter);
app.use('/api/v1/auth/verify-otp', otpLimiter);
app.post('/api/v1/orders', orderLeadLimiter);
app.post('/api/v1/leads', orderLeadLimiter);

// Short-lived in-memory cache for read-heavy public catalog routes (auto-invalidated on mutations)
const CATALOG_CACHE_TTL_MS = 15_000;
const catalogCache = new Map<string, { data: unknown; expiresAt: number }>();

function getCatalogCache<T>(key: string): T | null {
  const entry = catalogCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    catalogCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCatalogCache(key: string, data: unknown) {
  if (catalogCache.size > 200) {
    catalogCache.clear();
  }
  catalogCache.set(key, { data, expiresAt: Date.now() + CATALOG_CACHE_TTL_MS });
}

function invalidateCatalogCache() {
  catalogCache.clear();
}

// Server-side HMAC Staff & User Auth
const STAFF_TOKEN_SECRET =
  process.env.STAFF_TOKEN_SECRET ||
  crypto
    .createHash('sha256')
    .update(`qala-kz:${process.env.ADMIN_PIN || 'admin2026'}`)
    .digest('hex');

const USER_TOKEN_SECRET =
  process.env.USER_TOKEN_SECRET ||
  crypto
    .createHash('sha256')
    .update(`qala-kz-user:${STAFF_TOKEN_SECRET}`)
    .digest('hex');

const STAFF_PINS: Record<string, string> = {
  admin: process.env.ADMIN_PIN || 'admin2026',
  partner: process.env.PARTNER_PIN || 'partner2026',
  cashier: process.env.CASHIER_PIN || 'cashier2026',
  courier: process.env.COURIER_PIN || 'courier2026',
};

function signStaffToken(role: string, storeSlug?: string): { token: string; expiresAt: number; storeSlug?: string } {
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const payloadObj: { role: string; exp: number; storeSlug?: string } = { role, exp: expiresAt };
  if (storeSlug) payloadObj.storeSlug = storeSlug;
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', STAFF_TOKEN_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt, ...(storeSlug ? { storeSlug } : {}) };
}

function verifyStaffToken(
  token: string,
  requiredRoles?: string | string[]
): { role: string; storeSlug?: string } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', STAFF_TOKEN_SECRET).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
      storeSlug?: string;
    };
    if (!parsed.role || !parsed.exp || parsed.exp < Date.now()) return null;
    if (requiredRoles) {
      const allowed = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
      if (!allowed.includes(parsed.role)) return null;
    }
    return { role: parsed.role, ...(parsed.storeSlug ? { storeSlug: parsed.storeSlug } : {}) };
  } catch {
    return null;
  }
}

function extractValidStaffToken(
  req: Request,
  requiredRoles?: string | string[]
): { role: string; storeSlug?: string } | null {
  const headerToken = String(req.headers['x-qala-staff-token'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  return verifyStaffToken(headerToken || bearerToken, requiredRoles);
}

function signUserToken(phone: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ phone, role: 'user', exp: expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', USER_TOKEN_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function extractValidUserToken(req: Request): { phone: string } | null {
  const headerToken = String(req.headers['x-qala-user-token'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const token = headerToken || bearerToken;
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', USER_TOKEN_SECRET).update(payload).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      phone?: string;
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'user' || !parsed.phone || !parsed.exp || parsed.exp < Date.now()) return null;
    return { phone: parsed.phone };
  } catch {
    return null;
  }
}

function isSafeImageValue(val: string): boolean {
  const s = String(val || '').trim();
  if (!s) return false;
  if (s.startsWith('/images/')) return s.length <= 500;
  if (/^https:\/\/[^\s<>"']+$/i.test(s)) return s.length <= 2000;
  if (/^http:\/\/localhost(:\d+)?\/[^\s<>"']+$/i.test(s)) return s.length <= 500;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) {
    return s.length <= 1_800_000;
  }
  return false;
}

app.post('/api/v1/staff/auth', staffAuthLimiter, (req: Request, res: Response) => {
  const role = String(req.body?.role || '').trim();
  const pin = String(req.body?.pin || '').trim();
  const requestedStoreSlug = String(req.body?.storeSlug || '').trim();

  if (pin && (role === 'partner' || role === 'cashier')) {
    const rows = db.prepare('SELECT slug, legal_json FROM stores').all() as Array<{
      slug: string;
      legal_json: string;
    }>;
    const ordered = requestedStoreSlug
      ? [...rows.filter((r) => r.slug === requestedStoreSlug), ...rows.filter((r) => r.slug !== requestedStoreSlug)]
      : rows;
    for (const r of ordered) {
      let legal: Record<string, unknown> = {};
      try {
        legal = JSON.parse(r.legal_json || '{}');
      } catch {
        legal = {};
      }
      const storePin = role === 'partner' ? String(legal.partnerPin || '').trim() : String(legal.cashierPin || '').trim();
      if (storePin && storePin === pin) {
        const signed = signStaffToken(role, r.slug);
        res.json({ role, ...signed });
        return;
      }
    }
  }

  const expected = STAFF_PINS[role];
  if (!expected || pin !== expected) {
    res.status(401).json({ error: 'Неверный код доступа' });
    return;
  }
  const signed = signStaffToken(role);
  res.json({ role, ...signed });
});

app.post('/api/v1/staff/reset-pin/request', otpLimiter, (req: Request, res: Response) => {
  const phone = normalizePhone(String(req.body?.phone || ''));
  if (!phone || phone.replace(/\D/g, '').length < 11) {
    res.status(400).json({ error: 'Укажите корректный номер телефона владельца (+7 ...)' });
    return;
  }
  const rows = db.prepare('SELECT slug, name_ru, legal_json FROM stores').all() as Array<{
    slug: string;
    name_ru: string;
    legal_json: string;
  }>;
  const ownedStores = rows.filter((r) => {
    try {
      const legal = JSON.parse(r.legal_json || '{}') as { ownerPhone?: string };
      return Boolean(legal.ownerPhone && normalizePhone(legal.ownerPhone) === phone);
    } catch {
      return false;
    }
  });
  if (ownedStores.length === 0) {
    res.status(404).json({
      error: 'Этот номер не привязан как владелец ни к одному заведению. Обратитесь к администратору QALA.',
    });
    return;
  }
  const code = String(crypto.randomInt(1000, 10000));
  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.prepare(
    `INSERT INTO otp_codes (phone, code, channel, expires_at) VALUES (?, ?, 'sms', ?)
     ON CONFLICT(phone) DO UPDATE SET code = excluded.code, channel = 'sms', expires_at = excluded.expires_at`
  ).run(`staff:${phone}`, code, expiresAt);

  const hasRealProvider = Boolean(process.env.MOBIZON_API_KEY || process.env.KAZINFOTECH_API_KEY);
  const exposeSandboxCode = !hasRealProvider && process.env.ALLOW_SANDBOX_OTP !== 'false';
  console.log(`[STAFF PIN RESET OTP] ${phone} -> ${code} (stores: ${ownedStores.map((s) => s.slug).join(', ')})`);
  res.json({
    ok: true,
    storeNames: ownedStores.map((s) => s.name_ru),
    ...(exposeSandboxCode ? { sandboxCode: code } : {}),
    message: `SMS-код для сброса PIN отправлен на ${phone}`,
  });
});

app.post('/api/v1/staff/reset-pin/confirm', otpLimiter, (req: Request, res: Response) => {
  const phone = normalizePhone(String(req.body?.phone || ''));
  const code = String(req.body?.code || '').trim();
  const newPin = String(req.body?.newPin || '').trim();
  if (!phone || !code) {
    res.status(400).json({ error: 'Укажите номер телефона и код из SMS' });
    return;
  }
  if (newPin.length < 4 || newPin.length > 32) {
    res.status(400).json({ error: 'Новый PIN-код должен содержать от 4 до 32 символов' });
    return;
  }

  const row = db.prepare('SELECT * FROM otp_codes WHERE phone = ?').get(`staff:${phone}`) as
    | Record<string, unknown>
    | undefined;
  const hasRealProvider = Boolean(process.env.MOBIZON_API_KEY || process.env.KAZINFOTECH_API_KEY);
  const allowSandbox = !hasRealProvider && process.env.ALLOW_SANDBOX_OTP !== 'false';
  const isExpired = row ? Number(row.expires_at || 0) < Date.now() : true;
  if (!(allowSandbox && code === '1111')) {
    if (!row || isExpired || String(row.code) !== code) {
      res.status(400).json({ error: isExpired && row ? 'Срок действия кода истёк' : 'Неверный код подтверждения' });
      return;
    }
  }
  db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(`staff:${phone}`);

  const rows = db.prepare('SELECT slug, legal_json FROM stores').all() as Array<{
    slug: string;
    legal_json: string;
  }>;
  const updatedSlugs: string[] = [];
  for (const r of rows) {
    let legal: Record<string, unknown> = {};
    try {
      legal = JSON.parse(r.legal_json || '{}');
    } catch {
      legal = {};
    }
    if (legal.ownerPhone && normalizePhone(String(legal.ownerPhone)) === phone) {
      const nextLegal = { ...legal, partnerPin: newPin };
      db.prepare('UPDATE stores SET legal_json = ? WHERE slug = ?').run(JSON.stringify(nextLegal), r.slug);
      updatedSlugs.push(r.slug);
    }
  }
  if (updatedSlugs.length === 0) {
    res.status(404).json({ error: 'Заведение владельца не найдено' });
    return;
  }
  res.json({
    ok: true,
    storeSlugs: updatedSlugs,
    message: 'Новый PIN-код сохранён! Теперь войдите в кабинет партнёра.',
  });
});

app.use('/api/v1/admin', (req: Request, res: Response, next) => {
  if (!extractValidStaffToken(req, 'admin')) {
    res.status(401).json({ error: 'Требуется токен Супер-админа QALA' });
    return;
  }
  next();
});

// Swagger / OpenAPI Documentation (disabled in production)
if (process.env.NODE_ENV !== 'production') {
  app.get('/api/openapi.json', (_req: Request, res: Response) => {
    res.json(openApiSpec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
    customSiteTitle: 'QALA Super App API • Swagger',
  }));
} else {
  app.get('/api/openapi.json', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use('/api/docs', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

// SSE clients fallback so browser proxy environments without WS port forwarding also get instant updates
const sseClients = new Set<Response>();

function sanitizeBroadcastPayload(type: string, payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  const obj = payload as Record<string, unknown>;
  if (type === 'order.created' || type === 'order.updated') {
    return {
      id: obj.id,
      orderNumber: obj.orderNumber,
      storeSlug: obj.storeSlug,
      status: obj.status,
      paymentStatus: obj.paymentStatus,
      updatedAt: obj.updatedAt,
    };
  }
  if (type === 'notification.created') {
    return {
      orderId: obj.orderId,
      channel: obj.channel,
      createdAt: obj.createdAt,
    };
  }
  if (type === 'lead.created') {
    return {
      id: obj.id,
      lead_type: obj.lead_type,
      status: obj.status,
      created_at: obj.created_at,
    };
  }
  return payload;
}

function broadcastEvent(type: string, payload: unknown) {
  if (
    type.startsWith('store.') ||
    type.startsWith('product.') ||
    type.startsWith('banner.') ||
    type.startsWith('city.')
  ) {
    invalidateCatalogCache();
  }
  const safePayload = sanitizeBroadcastPayload(type, payload);
  const msg = JSON.stringify({ type, payload: safePayload, timestamp: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
  for (const res of sseClients) {
    try {
      res.write(`data: ${msg}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'connected', payload: { service: 'qala-realtime-ws', intervalSec: 5 } }));
});

app.get('/api/v1/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`data: ${JSON.stringify({ type: 'connected', payload: { transport: 'sse' } })}\n\n`);
  sseClients.add(res);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Helper mappers
function mapCity(row: Record<string, unknown>) {
  return {
    slug: row.slug as string,
    nameRu: row.name_ru as string,
    nameKz: row.name_kz as string,
    centerLat: Number(row.center_lat),
    centerLng: Number(row.center_lng),
    radiusKm: Number(row.radius_km),
    baseDeliveryFee: Number(row.base_delivery_fee),
    freeDeliveryFrom: Number(row.free_delivery_from),
    serviceFee: Number(row.service_fee),
    commissionPct: Number(row.commission_pct),
    isActive: Boolean(row.is_active),
    polygon: JSON.parse((row.polygon_json as string) || '[]'),
  };
}

function mapCategory(row: Record<string, unknown>) {
  return {
    slug: row.slug as string,
    nameRu: row.name_ru as string,
    nameKz: row.name_kz as string,
    badgeRu: row.badge_ru as string,
    badgeKz: row.badge_kz as string,
    subtitleRu: row.subtitle_ru as string,
    subtitleKz: row.subtitle_kz as string,
    image: row.image as string,
    sortOrder: Number(row.sort_order),
    bentoFeatured: Boolean(row.bento_featured),
  };
}

try {
  db.exec("ALTER TABLE stores ADD COLUMN legal_json TEXT DEFAULT '{}'");
} catch {
  // column already exists
}
try {
  db.exec("ALTER TABLE products ADD COLUMN moderation_status TEXT DEFAULT 'approved'");
} catch {
  // column already exists
}

function isSafeKaspiPayUrl(raw: string): boolean {
  const s = String(raw || '').trim();
  if (!s) return true;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return false;
    return u.hostname === 'pay.kaspi.kz' || u.hostname === 'kaspi.kz' || u.hostname.endsWith('.kaspi.kz');
  } catch {
    return false;
  }
}

function isStoreBlocked(legal: Record<string, unknown> | undefined | null): boolean {
  return Boolean(legal && legal.isBlocked === true);
}

function isStoreTopPinned(legal: Record<string, unknown> | undefined | null): boolean {
  if (!legal || legal.topPinned !== true) return false;
  if (typeof legal.topPinnedUntil === 'string' && legal.topPinnedUntil.trim()) {
    const untilMs = new Date(legal.topPinnedUntil).getTime();
    if (Number.isFinite(untilMs) && untilMs + 86_400_000 < Date.now()) {
      return false;
    }
  }
  return true;
}

function mapStore(row: Record<string, unknown>) {
  const legalInfo = JSON.parse((row.legal_json as string) || '{}') as Record<string, unknown>;
  return {
    slug: row.slug as string,
    citySlug: row.city_slug as string,
    categorySlug: row.category_slug as string,
    nameRu: row.name_ru as string,
    nameKz: row.name_kz as string,
    descriptionRu: row.description_ru as string,
    descriptionKz: row.description_kz as string,
    cuisineRu: row.cuisine_ru as string,
    cuisineKz: row.cuisine_kz as string,
    image: row.image as string,
    rating: Number(row.rating),
    reviewsCount: Number(row.reviews_count),
    etaMin: Number(row.eta_min),
    etaMax: Number(row.eta_max),
    deliveryFee: Number(row.delivery_fee),
    freeDeliveryFrom: Number(row.free_delivery_from),
    minOrder: Number(row.min_order),
    workingHours: row.working_hours as string,
    isOpen: Boolean(row.is_open),
    opensAt: row.opens_at as string,
    lat: Number(row.lat),
    lng: Number(row.lng),
    addressRu: row.address_ru as string,
    addressKz: row.address_kz as string,
    tags: JSON.parse((row.tags_json as string) || '[]'),
    hasDiscount: Boolean(row.has_discount),
    discountLabelRu: (row.discount_label_ru as string) || '',
    discountLabelKz: (row.discount_label_kz as string) || '',
    topPinned: isStoreTopPinned(legalInfo),
    legalInfo,
  };
}

function mapPublicStore(row: Record<string, unknown>) {
  const full = mapStore(row);
  const kaspiPayUrl =
    typeof full.legalInfo?.kaspiPayUrl === 'string' && isSafeKaspiPayUrl(full.legalInfo.kaspiPayUrl)
      ? full.legalInfo.kaspiPayUrl
      : '';
  return {
    ...full,
    legalInfo: kaspiPayUrl ? { kaspiPayUrl } : {},
  };
}

function mapProduct(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    storeSlug: row.store_slug as string,
    sectionRu: row.section_ru as string,
    sectionKz: row.section_kz as string,
    nameRu: row.name_ru as string,
    nameKz: row.name_kz as string,
    weightRu: row.weight_ru as string,
    weightKz: row.weight_kz as string,
    compositionRu: row.composition_ru as string,
    compositionKz: row.composition_kz as string,
    price: Number(row.price),
    oldPrice: row.old_price !== null && row.old_price !== undefined ? Number(row.old_price) : null,
    image: row.image as string,
    inStock: Boolean(row.in_stock),
    isPopular: Boolean(row.is_popular),
    moderationStatus: (row.moderation_status as string) || 'approved',
    dailyLimit: row.daily_limit !== null && row.daily_limit !== undefined ? Number(row.daily_limit) : null,
    modifiers: JSON.parse((row.modifiers_json as string) || '[]'),
  };
}

function hashClientPhone(phone: string): string {
  const clean = String(phone || '').trim();
  if (!clean) return '';
  return 'guest_' + crypto.createHash('sha256').update(`qala-kz-salt:${clean}`).digest('hex').slice(0, 10);
}

function stripPhonesFromComment(comment: string): string {
  return String(comment || '').replace(/(\+?\d[\d\s\-()]{6,}\d)/g, '(телефон скрыт)');
}

function mapOrder(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    userPhone: row.user_phone as string,
    userName: row.user_name as string,
    clientHash: hashClientPhone(String(row.user_phone || '')),
    storeSlug: row.store_slug as string,
    storeNameRu: row.store_name_ru as string,
    storeNameKz: row.store_name_kz as string,
    status: row.status as string,
    items: JSON.parse((row.items_json as string) || '[]'),
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    promoCode: (row.promo_code as string) || '',
    bonusUsed: Number(row.bonus_used),
    bonusEarned: Number(row.bonus_earned),
    deliveryFee: Number(row.delivery_fee),
    serviceFee: Number(row.service_fee),
    total: Number(row.total),
    paymentMethod: row.payment_method as string,
    paymentStatus: row.payment_status as string,
    address: JSON.parse((row.address_json as string) || '{}'),
    leaveAtDoor: Boolean(row.leave_at_door),
    deliveryTimeSlot: row.delivery_time_slot as string,
    courierComment: (row.courier_comment as string) || '',
    cutleryCount: Number(row.cutlery_count),
    courierId: (row.courier_id as string) || '',
    courierName: (row.courier_name as string) || '',
    courierPhone: (row.courier_phone as string) || '',
    courierTransport: (row.courier_transport as string) || '',
    courierLat: row.courier_lat !== null ? Number(row.courier_lat) : null,
    courierLng: row.courier_lng !== null ? Number(row.courier_lng) : null,
    storeLat: Number(row.store_lat),
    storeLng: Number(row.store_lng),
    clientLat: Number(row.client_lat),
    clientLng: Number(row.client_lng),
    etaMinutes: Number(row.eta_minutes),
    ratingStore: row.rating_store !== null ? Number(row.rating_store) : null,
    ratingCourier: row.rating_courier !== null ? Number(row.rating_courier) : null,
    ratingReasons: JSON.parse((row.rating_reasons_json as string) || '[]'),
    ratingComment: (row.rating_comment as string) || '',
    proofPhoto: (row.proof_photo as string) || '',
    fulfillmentType: ((row.fulfillment_type as string) || 'delivery') as 'delivery' | 'pickup',
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

type MappedOrder = ReturnType<typeof mapOrder>;

const LARGE_ORDER_PREPAY_THRESHOLD = 15000;

function maskOrderForPartner(ord: MappedOrder): MappedOrder {
  const needsPhoneForKaspiOrLarge =
    (ord.paymentMethod === 'kaspi_remote' ||
      ord.paymentStatus === 'awaiting_verification' ||
      Number(ord.total) >= LARGE_ORDER_PREPAY_THRESHOLD) &&
    ord.status !== 'delivered' &&
    ord.status !== 'cancelled';

  return {
    ...ord,
    userPhone: needsPhoneForKaspiOrLarge ? ord.userPhone : '',
    userName: '',
    address: {
      id: '',
      label: '',
      street: 'Доставка курьером QALA',
      apartment: '',
      entrance: '',
      floor: '',
      intercom: '',
      lat: 0,
      lng: 0,
      inZone: true,
    },
    courierComment: stripPhonesFromComment(ord.courierComment),
  };
}

function maskOrderForCourier(ord: MappedOrder): MappedOrder {
  const unlocked = ord.status === 'on_the_way' || ord.status === 'at_door';
  if (unlocked) {
    return ord;
  }
  const isDone = ord.status === 'delivered' || ord.status === 'cancelled';
  const rawAddr = (ord.address || {}) as Record<string, unknown>;
  return {
    ...ord,
    userPhone: '',
    userName: '',
    address: {
      ...rawAddr,
      street: isDone ? 'Доставлено (адрес скрыт)' : String(rawAddr.street || ''),
      apartment: '',
      entrance: '',
      floor: '',
      intercom: '',
    },
    courierComment: isDone ? '' : stripPhonesFromComment(ord.courierComment),
  };
}

function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('8') && digits.length === 11) {
    return '+7' + digits.slice(1);
  }
  if (digits.startsWith('7')) {
    return '+' + digits;
  }
  return '+7' + digits;
}

function createOrderNotifications(
  userPhone: string,
  orderId: string,
  orderNumber: string,
  status: string,
  storeNameRu: string,
  storeNameKz: string
) {
  const templates: Record<string, { titleRu: string; titleKz: string; bodyRu: string; bodyKz: string }> = {
    created: {
      titleRu: `Заказ ${orderNumber} принят`,
      titleKz: `${orderNumber} тапсырысы қабылданды`,
      bodyRu: `${storeNameRu} получил ваш заказ. Следите за статусом в QALA!`,
      bodyKz: `${storeNameKz} тапсырысыңызды алды. Күйін QALA-да бақылаңыз!`,
    },
    cooking: {
      titleRu: `Готовим заказ ${orderNumber}`,
      titleKz: `${orderNumber} тапсырысы дайындалуда`,
      bodyRu: `${storeNameRu} начал готовить ваш заказ. Ищем ближайшего курьера QALA.`,
      bodyKz: `${storeNameKz} тапсырысыңызды дайындауды бастады.`,
    },
    on_the_way: {
      titleRu: `Курьер в пути • ${orderNumber}`,
      titleKz: `Курьер жолда • ${orderNumber}`,
      bodyRu: `Курьер забрал заказ из ${storeNameRu} и направляется к вам. Следите на карте!`,
      bodyKz: `Курьер ${storeNameKz} мекемесінен тапсырысты алып, сізге келе жатыр.`,
    },
    at_door: {
      titleRu: `Курьер у двери • ${orderNumber}`,
      titleKz: `Курьер есік алдында • ${orderNumber}`,
      bodyRu: `Курьер QALA уже у вашего подъезда/двери по заказу ${orderNumber}.`,
      bodyKz: `QALA курьері ${orderNumber} тапсырысымен есігіңіздің алдында.`,
    },
    delivered: {
      titleRu: `Заказ ${orderNumber} доставлен. Оцените заказ!`,
      titleKz: `${orderNumber} тапсырысы жеткізілді. Баға беріңіз!`,
      bodyRu: `Приятного аппетита! Поделитесь оценкой для ${storeNameRu} и курьера.`,
      bodyKz: `Ас болсын! ${storeNameKz} мен курьерге баға беріңіз.`,
    },
    cancelled: {
      titleRu: `Заказ ${orderNumber} отменён`,
      titleKz: `${orderNumber} тапсырысынан бас тартылды`,
      bodyRu: `Оформлен автовозврат оплаты по заказу ${orderNumber}.`,
      bodyKz: `${orderNumber} тапсырысы бойынша төлем автоматты түрде қайтарылды.`,
    },
  };

  const tpl = templates[status];
  if (!tpl) return;
  const now = new Date().toISOString();

  const insert = db.prepare(`
    INSERT INTO notifications (id, user_phone, order_id, channel, title_ru, title_kz, body_ru, body_kz, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);

  const pushId = 'ntf-push-' + crypto.randomUUID().slice(0, 8);
  const appId = 'ntf-app-' + crypto.randomUUID().slice(0, 8);
  insert.run(pushId, userPhone, orderId, 'web_push', tpl.titleRu, tpl.titleKz, tpl.bodyRu, tpl.bodyKz, now);
  insert.run(appId, userPhone, orderId, 'in_app', tpl.titleRu, tpl.titleKz, tpl.bodyRu, tpl.bodyKz, now);

  broadcastEvent('notification.created', {
    userPhone,
    orderId,
    titleRu: tpl.titleRu,
    titleKz: tpl.titleKz,
    bodyRu: tpl.bodyRu,
    bodyKz: tpl.bodyKz,
    channel: 'web_push',
    createdAt: now,
  });

  // Fire-and-forget real background Web Push to all subscribed devices of this user
  void sendWebPushToUser(userPhone, {
    orderId,
    status,
    titleRu: tpl.titleRu,
    titleKz: tpl.titleKz,
    bodyRu: tpl.bodyRu,
    bodyKz: tpl.bodyKz,
  }).catch(() => {});
}

// ==================== ROUTES ====================

app.get('/api/v1/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'QALA Universal Super App API',
    version: '1.0.0',
    wsClients: wss.clients.size,
    sseClients: sseClients.size,
  });
});

// ==================== WEB PUSH SUBSCRIPTIONS ====================

app.get('/api/v1/push/vapid-public-key', (_req: Request, res: Response) => {
  res.json({ publicKey: getVapidPublicKey() });
});

app.post('/api/v1/push/subscribe', (req: Request, res: Response) => {
  const userAuth = extractValidUserToken(req);
  if (!userAuth) {
    res.status(401).json({ error: 'Требуется авторизация пользователя' });
    return;
  }

  const endpoint = String(req.body?.endpoint || '').trim();
  const p256dh = String(req.body?.keys?.p256dh || '').trim();
  const auth = String(req.body?.keys?.auth || '').trim();
  const lang = req.body?.lang === 'kz' ? 'kz' : 'ru';
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 240);

  if (!endpoint.startsWith('https://') || endpoint.length > 1024 || !p256dh || !auth) {
    res.status(400).json({ error: 'Некорректные данные подписки Web Push' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO push_subscriptions (endpoint, user_phone, p256dh, auth, lang, user_agent, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_phone = excluded.user_phone,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      lang = excluded.lang,
      user_agent = excluded.user_agent,
      updated_at = excluded.updated_at
  `).run(endpoint, userAuth.phone, p256dh, auth, lang, userAgent, now, now);

  res.json({ ok: true });
});

app.post('/api/v1/push/unsubscribe', (req: Request, res: Response) => {
  const userAuth = extractValidUserToken(req);
  if (!userAuth) {
    res.status(401).json({ error: 'Требуется авторизация пользователя' });
    return;
  }
  const endpoint = String(req.body?.endpoint || '').trim();
  if (endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_phone = ?').run(
      endpoint,
      userAuth.phone
    );
  }
  res.json({ ok: true });
});

app.post('/api/v1/push/test', async (req: Request, res: Response) => {
  const userAuth = extractValidUserToken(req);
  if (!userAuth) {
    res.status(401).json({ error: 'Требуется авторизация пользователя' });
    return;
  }
  const result = await sendWebPushToUser(userAuth.phone, {
    titleRu: 'QALA • Уведомления включены',
    titleKz: 'QALA • Хабарландырулар қосылды',
    bodyRu: 'Теперь вы будете получать статусы заказа и курьера прямо на экран телефона.',
    bodyKz: 'Енді тапсырыс пен курьер күйі тікелей телефон экранына келеді.',
    urlRu: '/ru/orders',
    urlKz: '/kz/orders',
  });
  res.json({ ok: true, ...result });
});

app.get('/api/v1/cities', (_req: Request, res: Response) => {
  const rows = db.prepare('SELECT * FROM cities ORDER BY is_active DESC, slug ASC').all() as Record<string, unknown>[];
  res.json(rows.map(mapCity));
});

// Geocode & Delivery Zone Polygon Check (Abay streets + out-of-zone Edge Case 6)
const ABAY_ADDRESS_DIRECTORY = [
  { streetRu: 'пр. Абая, 42', streetKz: 'Абай даңғ., 42', city: 'abay', lat: 49.6369, lng: 72.8619, eta: '15–25', inZone: true },
  { streetRu: 'пр. Абая, 18', streetKz: 'Абай даңғ., 18', city: 'abay', lat: 49.6358, lng: 72.8588, eta: '15–20', inZone: true },
  { streetRu: 'ул. Курчатова, 15', streetKz: 'Курчатов к-сі, 15', city: 'abay', lat: 49.6388, lng: 72.8639, eta: '12–20', inZone: true },
  { streetRu: 'пр. Победы, 8', streetKz: 'Жеңіс даңғ., 8', city: 'abay', lat: 49.6404, lng: 72.8654, eta: '15–25', inZone: true },
  { streetRu: '3-й микрорайон, 12', streetKz: '3-ші шағын аудан, 12', city: 'abay', lat: 49.6381, lng: 72.8682, eta: '20–30', inZone: true },
  { streetRu: 'ул. Карагандинская, 24', streetKz: 'Қарағанды к-сі, 24', city: 'abay', lat: 49.6331, lng: 72.8608, eta: '20–30', inZone: true },
  { streetRu: 'с. Дубовка, ул. Центральная, 10 (вне зоны)', streetKz: 'Дубовка ауылы, Орталық к-сі, 10 (аймақтан тыс)', city: 'abay', lat: 49.685, lng: 72.935, eta: '—', inZone: false },
];

app.get('/api/v1/address-suggestions', (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const matches = q
    ? ABAY_ADDRESS_DIRECTORY.filter(
        (a) => a.streetRu.toLowerCase().includes(q) || a.streetKz.toLowerCase().includes(q)
      )
    : ABAY_ADDRESS_DIRECTORY;
  res.json(matches);
});

app.post('/api/v1/geocode', (req: Request, res: Response) => {
  const { street = '', lat, lng, city = 'abay' } = req.body || {};
  const cityRow = db.prepare('SELECT * FROM cities WHERE slug = ?').get(city) as Record<string, unknown> | undefined;
  const cityObj = cityRow ? mapCity(cityRow) : null;

  const strLower = String(street).toLowerCase();
  const preset = ABAY_ADDRESS_DIRECTORY.find(
    (a) => a.streetRu.toLowerCase() === strLower || a.streetKz.toLowerCase() === strLower
  );

  if (preset) {
    res.json({
      streetRu: preset.streetRu,
      streetKz: preset.streetKz,
      lat: preset.lat,
      lng: preset.lng,
      eta: preset.eta,
      inZone: preset.inZone,
    });
    return;
  }

  const targetLat = typeof lat === 'number' ? lat : cityObj?.centerLat ?? 49.6369;
  const targetLng = typeof lng === 'number' ? lng : cityObj?.centerLng ?? 72.8619;

  // Haversine distance from city center
  const R = 6371;
  const dLat = ((targetLat - (cityObj?.centerLat ?? 49.6369)) * Math.PI) / 180;
  const dLng = ((targetLng - (cityObj?.centerLng ?? 72.8619)) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(((cityObj?.centerLat ?? 49.6369) * Math.PI) / 180) *
      Math.cos((targetLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const distKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const outOfZoneByKeyword =
    strLower.includes('дубовка') || strLower.includes('вне зоны') || strLower.includes('аймақтан тыс') || strLower.includes('шахтинск');

  const isPointInPolygon = (latPt: number, lngPt: number, poly: number[][]): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const yi = poly[i][1];
      const xj = poly[j][0];
      const yj = poly[j][1];
      const intersect =
        yi > lngPt !== yj > lngPt &&
        latPt < ((xj - xi) * (lngPt - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const poly = Array.isArray(cityObj?.polygon) ? (cityObj.polygon as number[][]) : [];
  const inZoneByGeo =
    poly.length >= 3
      ? isPointInPolygon(targetLat, targetLng, poly)
      : distKm <= (cityObj?.radiusKm ?? 4.5);
  const inZone = !outOfZoneByKeyword && inZoneByGeo;

  res.json({
    streetRu: street || 'пр. Абая, 42',
    streetKz: street || 'Абай даңғ., 42',
    lat: targetLat,
    lng: targetLng,
    distanceKm: Number(distKm.toFixed(2)),
    eta: inZone ? (distKm < 1.5 ? '15–25' : '20–35') : '—',
    inZone,
  });
});

app.get('/api/v1/home', (_req: Request, res: Response) => {
  const cached = getCatalogCache<Record<string, unknown>>('home');
  if (cached) {
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
    res.json(cached);
    return;
  }

  const categories = (db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all() as Record<string, unknown>[]).map(mapCategory);
  const banners = (db.prepare('SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC').all() as Record<string, unknown>[]).map((b) => ({
    id: b.id,
    titleRu: b.title_ru,
    titleKz: b.title_kz,
    subtitleRu: b.subtitle_ru,
    subtitleKz: b.subtitle_kz,
    promoCode: b.promo_code,
    ctaRu: b.cta_ru,
    ctaKz: b.cta_kz,
    targetUrl: b.target_url,
    image: b.image,
  }));
  const stores = (db.prepare('SELECT * FROM stores ORDER BY is_open DESC, rating DESC').all() as Record<string, unknown>[]).map(mapPublicStore);

  const dealRows = db
    .prepare(
      `SELECT p.*, s.name_ru AS store_name_ru, s.name_kz AS store_name_kz,
              s.image AS store_image,
              s.eta_min AS store_eta_min, s.eta_max AS store_eta_max,
              s.delivery_fee AS store_delivery_fee, s.free_delivery_from AS store_free_delivery_from,
              s.min_order AS store_min_order
       FROM products p
       JOIN stores s ON p.store_slug = s.slug
       WHERE p.in_stock = 1
         AND s.is_open = 1
         AND (p.moderation_status IS NULL OR p.moderation_status = 'approved')
       ORDER BY
         CASE WHEN p.old_price IS NOT NULL AND p.old_price > p.price THEN 0 ELSE 1 END ASC,
         CASE WHEN p.old_price IS NOT NULL AND p.old_price > p.price THEN (p.old_price - p.price) * 1.0 / p.old_price ELSE 0 END DESC,
         p.is_popular DESC
       LIMIT 4`
    )
    .all() as Record<string, unknown>[];

  const dailyDeals = dealRows.map((row) => ({
    ...mapProduct(row),
    storeNameRu: String(row.store_name_ru || ''),
    storeNameKz: String(row.store_name_kz || ''),
    storeImage: String(row.store_image || ''),
    storeEtaMin: Number(row.store_eta_min || 20),
    storeEtaMax: Number(row.store_eta_max || 35),
    storeDeliveryFee: Number(row.store_delivery_fee || 0),
    storeFreeDeliveryFrom: Number(row.store_free_delivery_from || 4000),
    storeMinOrder: Number(row.store_min_order || 0),
  }));

  const payload = {
    categories,
    banners,
    stores,
    dailyDeals,
    popularSearches: {
      ru: ['Пепперони', 'Круассан', 'Авокадо', 'Пионы', 'Капучино', 'Филадельфия', 'Витамин D3'],
      kz: ['Пепперони', 'Круассан', 'Авокадо', 'Таушымылдық', 'Капучино', 'Филадельфия', 'D3 дәрумені'],
    },
  };
  setCatalogCache('home', payload);
  res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
  res.json(payload);
});

app.get('/api/v1/categories', (_req: Request, res: Response) => {
  const cached = getCatalogCache<unknown[]>('categories');
  if (cached) {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    res.json(cached);
    return;
  }
  const rows = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all() as Record<string, unknown>[];
  const payload = rows.map(mapCategory);
  setCatalogCache('categories', payload);
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
  res.json(payload);
});

app.get('/api/v1/stores', (req: Request, res: Response) => {
  const { category, tag, q, sort = 'rating', freeDelivery, discount, openNow, rating45 } = req.query;
  const cacheKey = `stores:${req.originalUrl}`;
  const cached = getCatalogCache<unknown[]>(cacheKey);
  if (cached) {
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
    res.json(cached);
    return;
  }

  const rows = db.prepare('SELECT * FROM stores').all() as Record<string, unknown>[];
  let list = rows
    .filter((r) => {
      try {
        return !isStoreBlocked(JSON.parse((r.legal_json as string) || '{}'));
      } catch {
        return true;
      }
    })
    .map(mapPublicStore);

  if (category && category !== 'all') {
    list = list.filter((s) => s.categorySlug === String(category));
  }
  if (tag) {
    const t = String(tag).toLowerCase();
    list = list.filter((s) => s.tags.includes(t));
  }
  if (q) {
    const query = String(q).trim().toLowerCase();
    list = list.filter(
      (s) =>
        s.nameRu.toLowerCase().includes(query) ||
        s.nameKz.toLowerCase().includes(query) ||
        s.cuisineRu.toLowerCase().includes(query) ||
        s.cuisineKz.toLowerCase().includes(query)
    );
  }
  if (freeDelivery === 'true') {
    list = list.filter((s) => s.deliveryFee === 0);
  }
  if (discount === 'true') {
    list = list.filter((s) => s.hasDiscount);
  }
  if (openNow === 'true') {
    list = list.filter((s) => s.isOpen);
  }
  if (rating45 === 'true') {
    list = list.filter((s) => s.rating >= 4.5);
  }

  // Always show open stores ahead of closed, then TOP-pinned promoted venues, then user sort
  list.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    if (Boolean(a.topPinned) !== Boolean(b.topPinned)) return a.topPinned ? -1 : 1;
    if (sort === 'faster') return a.etaMin - b.etaMin;
    if (sort === 'cheaper') return a.deliveryFee - b.deliveryFee || a.minOrder - b.minOrder;
    return b.rating - a.rating;
  });

  setCatalogCache(cacheKey, list);
  res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
  res.json(list);
});

app.get('/api/v1/stores/:slug', (req: Request, res: Response) => {
  const slug = String(req.params.slug);
  const staff = extractValidStaffToken(req, ['admin', 'partner', 'cashier']);
  if (staff && staff.storeSlug && staff.storeSlug !== slug) {
    res.status(403).json({ error: 'Доступ разрешён только к вашему заведению' });
    return;
  }
  const isStaff = Boolean(staff);
  if (!isStaff) {
    const cached = getCatalogCache<Record<string, unknown>>(`store:${slug}`);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
      res.json(cached);
      return;
    }
  }

  const row = db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Store not found' });
    return;
  }
  if (!isStaff) {
    try {
      const legal = JSON.parse((row.legal_json as string) || '{}') as Record<string, unknown>;
      if (isStoreBlocked(legal)) {
        res.status(403).json({ error: 'Витрина заведения временно приостановлена' });
        return;
      }
    } catch {
      // ignore
    }
  }
  const store = isStaff ? mapStore(row) : mapPublicStore(row);
  const productRows = db
    .prepare('SELECT * FROM products WHERE store_slug = ? ORDER BY is_popular DESC, rowid ASC')
    .all(store.slug) as Record<string, unknown>[];
  const allProducts = productRows.map(mapProduct);
  const products = isStaff ? allProducts : allProducts.filter((p) => p.moderationStatus === 'approved');

  const payload = { ...store, products };
  if (!isStaff) {
    setCatalogCache(`store:${slug}`, payload);
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
  }
  res.json(payload);
});

app.get('/api/v1/search', (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (q.length < 2) {
    res.json({ stores: [], products: [] });
    return;
  }

  const allStores = (db.prepare('SELECT * FROM stores').all() as Record<string, unknown>[]).map(mapPublicStore);
  const storeMap = new Map(allStores.map((s) => [s.slug, s]));

  const stores = allStores.filter(
    (s) =>
      s.nameRu.toLowerCase().includes(q) ||
      s.nameKz.toLowerCase().includes(q) ||
      s.cuisineRu.toLowerCase().includes(q) ||
      s.cuisineKz.toLowerCase().includes(q) ||
      s.descriptionRu.toLowerCase().includes(q)
  );

  const allProducts = (db.prepare('SELECT * FROM products').all() as Record<string, unknown>[])
    .map(mapProduct)
    .filter((p) => p.moderationStatus === 'approved');
  const products = allProducts
    .filter(
      (p) =>
        p.nameRu.toLowerCase().includes(q) ||
        p.nameKz.toLowerCase().includes(q) ||
        p.compositionRu.toLowerCase().includes(q) ||
        p.compositionKz.toLowerCase().includes(q)
    )
    .map((p) => {
      const st = storeMap.get(p.storeSlug);
      return {
        ...p,
        storeNameRu: st?.nameRu || '',
        storeNameKz: st?.nameKz || '',
        storeEtaMin: st?.etaMin || 15,
        storeEtaMax: st?.etaMax || 25,
        storeIsOpen: st?.isOpen ?? true,
      };
    });

  if (stores.length === 0 && products.length === 0) {
    try {
      db.prepare(
        'INSERT INTO analytics_events (id, event_type, target, meta_json, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), 'empty_search', q.slice(0, 160), JSON.stringify({ query: q.slice(0, 160) }), new Date().toISOString());
    } catch {
      // ignore analytics write errors
    }
  }

  res.json({ stores, products });
});

app.post('/api/v1/analytics', (req: Request, res: Response) => {
  const { eventType, target, meta } = (req.body || {}) as {
    eventType?: string;
    target?: string;
    meta?: Record<string, unknown>;
  };
  if (!eventType || typeof eventType !== 'string') {
    res.status(400).json({ error: 'eventType is required' });
    return;
  }
  try {
    const serializedMeta = JSON.stringify(meta && typeof meta === 'object' ? meta : {});
    const safeMeta = serializedMeta.length <= 2048 ? serializedMeta : '{}';
    db.prepare(
      'INSERT INTO analytics_events (id, event_type, target, meta_json, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      crypto.randomUUID(),
      eventType.slice(0, 64),
      String(target || '').slice(0, 160),
      safeMeta,
      new Date().toISOString()
    );
  } catch {
    // ignore analytics write errors
  }
  res.json({ ok: true });
});

// ==================== AUTH & PROFILE ====================

async function sendRealOtpViaProvider(params: {
  phone: string;
  code: string;
  channel: 'whatsapp' | 'sms';
}): Promise<{ sent: boolean; provider: string }> {
  const { phone, code, channel } = params;
  const digits = phone.replace(/\D/g, '');
  const messageText = `QALA: ваш код подтверждения ${code}. Никому не сообщайте этот код.`;

  if (channel === 'whatsapp' && process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID) {
    try {
      const resp = await fetch(
        `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: digits,
            type: 'text',
            text: { body: messageText },
          }),
        }
      );
      if (resp.ok) return { sent: true, provider: 'whatsapp_cloud' };
    } catch {
      // fall through to fallback
    }
  }

  if (channel === 'sms' && process.env.MOBIZON_API_KEY) {
    try {
      const qs = new URLSearchParams({
        apiKey: process.env.MOBIZON_API_KEY,
        recipient: digits,
        text: messageText,
      });
      if (process.env.MOBIZON_SENDER_ID) {
        qs.set('from', process.env.MOBIZON_SENDER_ID);
      }
      const resp = await fetch(`https://api.mobizon.kz/service/message/sendsmsmessage?${qs.toString()}`);
      if (resp.ok) {
        const data = (await resp.json()) as { code?: number };
        if (data.code === 0) return { sent: true, provider: 'mobizon' };
      }
    } catch {
      // fall through
    }
  }

  if (channel === 'sms' && process.env.KAZINFOTECH_API_KEY) {
    try {
      const resp = await fetch('https://api.kazinfotech.kz/v1/sms/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.KAZINFOTECH_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone: digits,
          text: messageText,
          sender: process.env.KAZINFOTECH_SENDER || 'QALA',
        }),
      });
      if (resp.ok) return { sent: true, provider: 'kazinfotech' };
    } catch {
      // fall through
    }
  }

  return { sent: false, provider: 'sandbox' };
}

const otpFailedAttempts = new Map<string, number>();

app.post('/api/v1/auth/send-otp', async (req: Request, res: Response) => {
  const phone = normalizePhone(req.body?.phone || '');
  const channel = req.body?.channel === 'sms' ? 'sms' : 'whatsapp';
  if (phone.length < 11) {
    res.status(400).json({ error: 'Введите корректный номер телефона (+7...)' });
    return;
  }

  const code = String(crypto.randomInt(1000, 10000));
  const expiresAt = Date.now() + 5 * 60 * 1000;
  otpFailedAttempts.delete(phone);

  db.prepare(`
    INSERT INTO otp_codes (phone, code, channel, expires_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(phone) DO UPDATE SET code = excluded.code, channel = excluded.channel, expires_at = excluded.expires_at
  `).run(phone, code, channel, expiresAt);

  const delivery = await sendRealOtpViaProvider({ phone, code, channel });
  const isSandbox = !delivery.sent;
  const exposeSandboxCode = isSandbox && process.env.ALLOW_SANDBOX_OTP !== 'false';

  res.json({
    ok: true,
    phone,
    channel,
    provider: delivery.provider,
    sandboxMode: isSandbox,
    resendAfterSec: 45,
    ...(exposeSandboxCode ? { sandboxCode: code } : {}),
    message:
      channel === 'whatsapp'
        ? `Код отправлен в WhatsApp на ${phone}`
        : `SMS с кодом отправлено на ${phone}`,
  });
});

app.post('/api/v1/auth/verify-otp', (req: Request, res: Response) => {
  const phone = normalizePhone(req.body?.phone || '');
  const code = String(req.body?.code || '').trim();

  const row = db.prepare('SELECT * FROM otp_codes WHERE phone = ?').get(phone) as Record<string, unknown> | undefined;
  const hasRealProvider = Boolean(
    process.env.MOBIZON_API_KEY ||
      process.env.KAZINFOTECH_API_KEY ||
      (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID)
  );
  const allowUniversalTestCode = !hasRealProvider && process.env.ALLOW_SANDBOX_OTP !== 'false';
  const isExpired = row ? Number(row.expires_at || 0) < Date.now() : true;

  if (!(allowUniversalTestCode && code === '1111')) {
    if (!row || isExpired || String(row.code) !== code) {
      if (row && !isExpired) {
        const fails = (otpFailedAttempts.get(phone) || 0) + 1;
        if (fails >= 5) {
          db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);
          otpFailedAttempts.delete(phone);
          res.status(429).json({ error: 'Превышено число попыток. Запросите новый код.' });
          return;
        }
        otpFailedAttempts.set(phone, fails);
      }
      res.status(400).json({
        error: isExpired && row ? 'Срок действия кода истёк, запросите новый' : 'Неверный код подтверждения',
      });
      return;
    }
    otpFailedAttempts.delete(phone);
    db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);
  }

  let userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Record<string, unknown> | undefined;
  if (!userRow) {
    const id = 'u-' + crypto.randomUUID().slice(0, 8);
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO users (id, phone, full_name, qala_plus_active, bonus_balance, favorites_json, addresses_json, cards_json, created_at)
      VALUES (?, ?, ?, 0, 500, '[]', ?, ?, ?)
    `).run(
      id,
      phone,
      'Клиент QALA',
      JSON.stringify([
        {
          id: 'addr-default',
          city: 'abay',
          label: 'Дом',
          street: 'пр. Абая, 42',
          apartment: '12',
          entrance: '1',
          floor: '3',
          intercom: '12',
          lat: 49.6369,
          lng: 72.8619,
          inZone: true,
        },
      ]),
      JSON.stringify([{ id: 'card-default', brand: 'Kaspi Gold', masked: '•••• 7701', expiry: '12/29', isDefault: true }]),
      now
    );
    userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Record<string, unknown>;
  }

  const signedUser = signUserToken(String(userRow.phone));
  res.json({
    token: signedUser.token,
    user: {
      id: userRow.id,
      phone: userRow.phone,
      fullName: userRow.full_name,
      qalaPlusActive: Boolean(userRow.qala_plus_active),
      qalaPlusPlan: userRow.qala_plus_plan,
      qalaPlusRenewsAt: userRow.qala_plus_renews_at,
      bonusBalance: Number(userRow.bonus_balance),
      favorites: JSON.parse((userRow.favorites_json as string) || '[]'),
      addresses: JSON.parse((userRow.addresses_json as string) || '[]'),
      cards: JSON.parse((userRow.cards_json as string) || '[]'),
    },
  });
});

app.get('/api/v1/users/:phone', (req: Request, res: Response) => {
  const phone = normalizePhone(String(req.params.phone));
  const userAuth = extractValidUserToken(req);
  const isAdmin = Boolean(extractValidStaffToken(req, 'admin'));
  if (!isAdmin && (!userAuth || userAuth.phone !== phone)) {
    res.status(401).json({ error: 'Требуется авторизация пользователя' });
    return;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Record<string, unknown> | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'Пользователь не найден' });
    return;
  }

  const orderRows = db
    .prepare('SELECT * FROM orders WHERE user_phone = ? ORDER BY created_at DESC')
    .all(phone) as Record<string, unknown>[];
  const notifRows = db
    .prepare('SELECT * FROM notifications WHERE user_phone = ? ORDER BY created_at DESC LIMIT 30')
    .all(phone) as Record<string, unknown>[];

  res.json({
    id: userRow.id,
    phone: userRow.phone,
    fullName: userRow.full_name,
    qalaPlusActive: Boolean(userRow.qala_plus_active),
    qalaPlusPlan: userRow.qala_plus_plan,
    qalaPlusRenewsAt: userRow.qala_plus_renews_at,
    bonusBalance: Number(userRow.bonus_balance),
    favorites: JSON.parse((userRow.favorites_json as string) || '[]'),
    addresses: JSON.parse((userRow.addresses_json as string) || '[]'),
    cards: JSON.parse((userRow.cards_json as string) || '[]'),
    orders: orderRows.map(mapOrder),
    notifications: notifRows.map((n) => ({
      id: n.id,
      orderId: n.order_id,
      channel: n.channel,
      titleRu: n.title_ru,
      titleKz: n.title_kz,
      bodyRu: n.body_ru,
      bodyKz: n.body_kz,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    })),
  });
});

app.patch('/api/v1/users/:phone', (req: Request, res: Response) => {
  const phone = normalizePhone(String(req.params.phone));
  const userAuth = extractValidUserToken(req);
  const isAdmin = Boolean(extractValidStaffToken(req, 'admin'));
  if (!isAdmin && (!userAuth || userAuth.phone !== phone)) {
    res.status(401).json({ error: 'Требуется авторизация пользователя' });
    return;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Record<string, unknown> | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'Пользователь не найден' });
    return;
  }

  if (!isAdmin && req.body?.qalaPlusActive === true) {
    res.status(403).json({
      error: 'Подписка QALA+ активируется после оплаты. Обратитесь в поддержку QALA для подключения.',
    });
    return;
  }

  const fullName = req.body?.fullName !== undefined ? String(req.body.fullName).slice(0, 120) : userRow.full_name;
  const qalaPlusActive =
    req.body?.qalaPlusActive !== undefined && (isAdmin || req.body.qalaPlusActive === false)
      ? req.body.qalaPlusActive
        ? 1
        : 0
      : Number(userRow.qala_plus_active);
  const qalaPlusPlan = isAdmin && req.body?.qalaPlusPlan !== undefined ? req.body.qalaPlusPlan : userRow.qala_plus_plan;
  const favoritesJson =
    req.body?.favorites !== undefined ? JSON.stringify(req.body.favorites) : (userRow.favorites_json as string);
  const addressesJson =
    req.body?.addresses !== undefined ? JSON.stringify(req.body.addresses) : (userRow.addresses_json as string);
  const cardsJson =
    req.body?.cards !== undefined ? JSON.stringify(req.body.cards) : (userRow.cards_json as string);

  db.prepare(`
    UPDATE users
    SET full_name = ?, qala_plus_active = ?, qala_plus_plan = ?, favorites_json = ?, addresses_json = ?, cards_json = ?
    WHERE phone = ?
  `).run(fullName, qalaPlusActive, qalaPlusPlan, favoritesJson, addressesJson, cardsJson, phone);

  if (req.body?.markNotificationsRead) {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_phone = ?').run(phone);
  }

  const updated = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Record<string, unknown>;
  res.json({
    id: updated.id,
    phone: updated.phone,
    fullName: updated.full_name,
    qalaPlusActive: Boolean(updated.qala_plus_active),
    qalaPlusPlan: updated.qala_plus_plan,
    qalaPlusRenewsAt: updated.qala_plus_renews_at,
    bonusBalance: Number(updated.bonus_balance),
    favorites: JSON.parse((updated.favorites_json as string) || '[]'),
    addresses: JSON.parse((updated.addresses_json as string) || '[]'),
    cards: JSON.parse((updated.cards_json as string) || '[]'),
  });
});

// ==================== PROMOCODES & ORDERS ====================

app.post('/api/v1/promocodes/validate', (req: Request, res: Response) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal || 0);
  const deliveryFee = Number(req.body?.deliveryFee || 0);

  if (!code) {
    res.status(400).json({ errorRu: 'Введите промокод', errorKz: 'Промокодты енгізіңіз' });
    return;
  }

  const promo = db.prepare('SELECT * FROM promocodes WHERE code = ? AND is_active = 1').get(code) as
    | Record<string, unknown>
    | undefined;
  if (!promo) {
    res.status(400).json({
      errorRu: 'Промокод не найден или истёк',
      errorKz: 'Промокод табылмады немесе мерзімі өтті',
    });
    return;
  }

  const minOrder = Number(promo.min_order);
  if (subtotal < minOrder) {
    res.status(400).json({
      errorRu: `Минимальная сумма для ${code} — ${minOrder.toLocaleString('ru-RU')} ₸`,
      errorKz: `${code} үшін ең төменгі сома — ${minOrder.toLocaleString('ru-RU')} ₸`,
    });
    return;
  }

  let discount = 0;
  let freeDelivery = false;
  if (promo.type === 'percent') {
    discount = Math.round((subtotal * Number(promo.value)) / 100);
  } else if (promo.type === 'fixed') {
    discount = Math.min(subtotal, Number(promo.value));
  } else if (promo.type === 'free_delivery') {
    discount = deliveryFee;
    freeDelivery = true;
  }

  res.json({
    code,
    type: promo.type,
    value: Number(promo.value),
    discount,
    freeDelivery,
    descriptionRu: promo.description_ru,
    descriptionKz: promo.description_kz,
  });
});

app.get('/api/v1/orders', (req: Request, res: Response) => {
  const { userPhone, storeSlug, status } = req.query;
  const isAdmin = Boolean(extractValidStaffToken(req, 'admin'));
  const staffPartnerOrCashier = extractValidStaffToken(req, ['partner', 'cashier', 'admin']);
  const userAuth = extractValidUserToken(req);

  if (!isAdmin) {
    if (storeSlug && !userPhone) {
      if (!staffPartnerOrCashier) {
        res.status(401).json({ error: 'Требуется авторизация партнёра или кассира' });
        return;
      }
      if (staffPartnerOrCashier.storeSlug && staffPartnerOrCashier.storeSlug !== String(storeSlug)) {
        res.status(403).json({ error: 'Доступ разрешён только к заказам вашего заведения' });
        return;
      }
    } else if (userPhone) {
      const targetPhone = normalizePhone(String(userPhone));
      if (!userAuth || userAuth.phone !== targetPhone) {
        res.status(401).json({ error: 'Требуется авторизация пользователя' });
        return;
      }
    } else {
      res.status(401).json({ error: 'Требуется авторизация администратора QALA' });
      return;
    }
  }

  let rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as Record<string, unknown>[];

  if (userPhone) {
    const p = normalizePhone(String(userPhone));
    rows = rows.filter((r) => r.user_phone === p);
  }
  if (storeSlug) {
    rows = rows.filter((r) => r.store_slug === String(storeSlug));
  }
  if (status) {
    const statuses = String(status).split(',');
    rows = rows.filter((r) => statuses.includes(String(r.status)));
  }

  const mapped = rows.map(mapOrder);
  if (storeSlug && !userPhone && !isAdmin) {
    res.json(mapped.map(maskOrderForPartner));
    return;
  }
  res.json(mapped);
});

app.get('/api/v1/orders/:id', (req: Request, res: Response) => {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(String(req.params.id)) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }
  const staff = extractValidStaffToken(req, ['admin', 'partner', 'cashier', 'courier']);
  const userAuth = extractValidUserToken(req);
  const isOwner = Boolean(userAuth && userAuth.phone === String(row.user_phone));
  if (!staff && !isOwner) {
    res.status(401).json({ error: 'Требуется авторизация для просмотра заказа' });
    return;
  }
  const ord = mapOrder(row);
  if (staff && !isOwner) {
    if (staff.role === 'partner' || staff.role === 'cashier') {
      res.json(maskOrderForPartner(ord));
      return;
    }
    if (staff.role === 'courier') {
      res.json(maskOrderForCourier(ord));
      return;
    }
  }
  res.json(ord);
});

function getCashCancelledCount14d(phone: string): number {
  const cutoff = new Date(Date.now() - 14 * 86400000).toISOString();
  const row = db
    .prepare(
      "SELECT COUNT(*) as cnt FROM orders WHERE user_phone = ? AND payment_method = 'cash' AND status = 'cancelled' AND created_at >= ?"
    )
    .get(phone, cutoff) as { cnt: number };
  return Number(row?.cnt || 0);
}

app.get('/api/v1/users/cash-eligibility', (req: Request, res: Response) => {
  const userAuth = extractValidUserToken(req);
  const phone = userAuth ? userAuth.phone : normalizePhone(String(req.query.phone || ''));
  if (!phone) {
    res.json({ cashAllowed: true, cancelledCashCount: 0 });
    return;
  }
  const cnt = getCashCancelledCount14d(phone);
  res.json({
    cashAllowed: cnt < 2,
    cancelledCashCount: cnt,
    reasonRu:
      cnt >= 2
        ? 'Оплата наличными временно отключена из-за частых отмен. Доступна предоплата Kaspi или картой.'
        : '',
  });
});

app.post('/api/v1/orders', (req: Request, res: Response) => {
  const userAuth = extractValidUserToken(req);
  if (!userAuth) {
    res.status(401).json({ error: 'Для оформления заказа подтвердите номер телефона' });
    return;
  }

  const body = req.body || {};
  const userPhone = userAuth.phone;
  const fulfillmentType: 'delivery' | 'pickup' = body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';

  if (body.paymentMethod === 'cash' && getCashCancelledCount14d(userPhone) >= 2) {
    res.status(400).json({
      error: 'Оплата наличными временно недоступна (2+ отмен за 14 дней). Выберите Kaspi или карту.',
    });
    return;
  }

  const storeRow = db.prepare('SELECT * FROM stores WHERE slug = ?').get(String(body.storeSlug || '')) as
    | Record<string, unknown>
    | undefined;

  if (!storeRow) {
    res.status(400).json({ error: 'Заведение не найдено' });
    return;
  }
  if (!storeRow.is_open) {
    res.status(400).json({ error: 'Заведение сейчас закрыто' });
    return;
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Корзина пуста' });
    return;
  }

  // Server-side authoritative pricing & inventory validation
  const verifiedItems: Array<{
    productId: string;
    nameRu: string;
    nameKz: string;
    price: number;
    quantity: number;
    image: string;
    selectedModifiers: string[];
  }> = [];
  let subtotal = 0;

  for (const rawIt of rawItems as Array<{
    productId?: string;
    quantity?: number;
    selectedModifiers?: string[];
  }>) {
    const productId = String(rawIt.productId || '').trim();
    const quantity = Math.floor(Number(rawIt.quantity || 0));
    if (!productId || !Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
      res.status(400).json({ error: 'Некорректное количество товара в корзине' });
      return;
    }
    const pRow = db.prepare('SELECT * FROM products WHERE id = ? AND store_slug = ?').get(
      productId,
      storeRow.slug as string
    ) as Record<string, unknown> | undefined;
    if (!pRow) {
      res.status(400).json({ error: 'Один из товаров не найден в этом заведении' });
      return;
    }
    if (!pRow.in_stock || (pRow.moderation_status && pRow.moderation_status !== 'approved')) {
      res.status(400).json({ error: `Товар «${String(pRow.name_ru)}» сейчас недоступен` });
      return;
    }
    if (pRow.daily_limit !== null && pRow.daily_limit !== undefined && quantity > Number(pRow.daily_limit)) {
      res.status(400).json({
        error: `Позиции «${String(pRow.name_ru)}» осталось всего ${Number(pRow.daily_limit)} шт.`,
      });
      return;
    }

    let modifierPrice = 0;
    const selectedMods = Array.isArray(rawIt.selectedModifiers)
      ? rawIt.selectedModifiers.map((m) => String(m))
      : [];
    let modGroups: Array<{ options?: Array<{ labelRu?: string; labelKz?: string; price?: number }> }> = [];
    try {
      modGroups = JSON.parse((pRow.modifiers_json as string) || '[]');
    } catch {
      modGroups = [];
    }
    if (selectedMods.length > 0 && Array.isArray(modGroups)) {
      for (const sel of selectedMods) {
        for (const grp of modGroups) {
          const opt = (grp.options || []).find((o) => o.labelRu === sel || o.labelKz === sel);
          if (opt) {
            modifierPrice += Math.max(0, Number(opt.price || 0));
            break;
          }
        }
      }
    }

    const unitPrice = Math.max(0, Number(pRow.price)) + modifierPrice;
    subtotal += unitPrice * quantity;
    verifiedItems.push({
      productId,
      nameRu: String(pRow.name_ru),
      nameKz: String(pRow.name_kz),
      price: unitPrice,
      quantity,
      image: String(pRow.image || ''),
      selectedModifiers: selectedMods,
    });
  }

  const address = body.address && typeof body.address === 'object' ? body.address : {
    city: 'abay',
    street: 'пр. Абая, 42',
    apartment: '18',
    entrance: '2',
    floor: '4',
    intercom: '18К',
    lat: 49.6369,
    lng: 72.8619,
  };
  const addressJson = JSON.stringify(address);
  if (addressJson.length > 2048) {
    res.status(400).json({ error: 'Слишком длинный адрес доставки' });
    return;
  }

  const id = 'ord-' + crypto.randomUUID().slice(0, 8);
  const orderNumber = 'QL-' + crypto.randomInt(2000, 10000);
  const now = new Date().toISOString();
  const clientLat = Number.isFinite(Number(address.lat)) ? Number(address.lat) : 49.6369;
  const clientLng = Number.isFinite(Number(address.lng)) ? Number(address.lng) : 72.8619;
  const storeLat = Number.isFinite(Number(storeRow.lat)) ? Number(storeRow.lat) : 49.6369;
  const storeLng = Number.isFinite(Number(storeRow.lng)) ? Number(storeRow.lng) : 72.8619;

  let storeLegal: Record<string, unknown> = {};
  try {
    storeLegal = JSON.parse((storeRow.legal_json as string) || '{}');
  } catch {
    storeLegal = {};
  }
  if (isStoreBlocked(storeLegal)) {
    res.status(403).json({ error: 'Заведение временно не принимает заказы' });
    return;
  }
  const paymentMethod = String(body.paymentMethod || 'kaspi');
  const hasKaspiPayLink =
    typeof storeLegal.kaspiPayUrl === 'string' &&
    storeLegal.kaspiPayUrl.trim().length > 0 &&
    isSafeKaspiPayUrl(storeLegal.kaspiPayUrl);
  const paymentStatus =
    paymentMethod === 'kaspi_remote' || (paymentMethod === 'kaspi' && hasKaspiPayLink)
      ? 'awaiting_verification'
      : 'pay_on_delivery';

  const updatedProductsToBroadcast: ReturnType<typeof mapProduct>[] = [];

  db.exec('BEGIN IMMEDIATE');
  try {
    const userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(userPhone) as
      | Record<string, unknown>
      | undefined;
    const qalaPlusActive = userRow ? Boolean(userRow.qala_plus_active) : false;
    const userName = String(body.userName || (userRow?.full_name as string) || 'Клиент QALA').slice(0, 120);

    const baseStoreFee = Number(storeRow.delivery_fee);
    const freeThreshold = Number(storeRow.free_delivery_from);
    let deliveryFee =
      fulfillmentType === 'pickup' || qalaPlusActive || subtotal >= freeThreshold ? 0 : baseStoreFee;

    let discount = 0;
    const promoCode = String(body.promoCode || '').trim().toUpperCase();
    if (promoCode) {
      const promo = db.prepare('SELECT * FROM promocodes WHERE code = ? AND is_active = 1').get(promoCode) as
        | Record<string, unknown>
        | undefined;
      if (promo && subtotal >= Number(promo.min_order)) {
        if (promo.type === 'percent') {
          discount = Math.round((subtotal * Number(promo.value)) / 100);
        } else if (promo.type === 'fixed') {
          discount = Math.min(subtotal, Number(promo.value));
        } else if (promo.type === 'free_delivery') {
          deliveryFee = 0;
        }
        db.prepare('UPDATE promocodes SET usage_count = usage_count + 1 WHERE code = ?').run(promoCode);
      }
    }

    const serviceFee = 0;
    let bonusUsed = 0;
    if (body.useBonuses && userRow) {
      const available = Number(userRow.bonus_balance);
      const maxApplicable = Math.max(0, subtotal - discount);
      bonusUsed = Math.min(available, maxApplicable);
    }

    const total = Math.max(0, subtotal - discount - bonusUsed + deliveryFee + serviceFee);
    const bonusEarned = qalaPlusActive ? Math.round(subtotal * 0.05) : Math.round(subtotal * 0.01);

    if (userRow) {
      const nextBalance = Math.max(0, Number(userRow.bonus_balance) - bonusUsed + bonusEarned);
      db.prepare('UPDATE users SET bonus_balance = ? WHERE phone = ?').run(nextBalance, userPhone);
    }

    db.prepare(`
      INSERT INTO orders (
        id, order_number, user_phone, user_name, store_slug, store_name_ru, store_name_kz,
        status, items_json, subtotal, discount, promo_code, bonus_used, bonus_earned,
        delivery_fee, service_fee, total, payment_method, payment_status,
        address_json, leave_at_door, delivery_time_slot, courier_comment, cutlery_count,
        courier_id, courier_name, courier_phone, courier_transport,
        courier_lat, courier_lng, store_lat, store_lng, client_lat, client_lng,
        eta_minutes, fulfillment_type, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'created', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      orderNumber,
      userPhone,
      userName,
      storeRow.slug as string,
      storeRow.name_ru as string,
      storeRow.name_kz as string,
      JSON.stringify(verifiedItems),
      subtotal,
      discount,
      promoCode,
      bonusUsed,
      bonusEarned,
      deliveryFee,
      serviceFee,
      total,
      paymentMethod,
      paymentStatus,
      addressJson,
      body.leaveAtDoor ? 1 : 0,
      body.deliveryTimeSlot || 'asap',
      String(body.courierComment || '').slice(0, 500),
      Math.min(20, Math.max(0, Number(body.cutleryCount ?? 1))),
      storeLat,
      storeLng,
      storeLat,
      storeLng,
      clientLat,
      clientLng,
      Number(storeRow.eta_max || 25),
      fulfillmentType,
      now,
      now
    );

    for (const it of verifiedItems) {
      const pRow = db.prepare('SELECT * FROM products WHERE id = ?').get(it.productId) as
        | Record<string, unknown>
        | undefined;
      if (pRow && pRow.daily_limit !== null && pRow.daily_limit !== undefined) {
        const nextLimit = Math.max(0, Number(pRow.daily_limit) - it.quantity);
        const nextInStock = nextLimit === 0 ? 0 : Number(pRow.in_stock);
        db.prepare('UPDATE products SET daily_limit = ?, in_stock = ? WHERE id = ?').run(
          nextLimit,
          nextInStock,
          it.productId
        );
        updatedProductsToBroadcast.push(
          mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(it.productId) as Record<string, unknown>)
        );
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    console.error('[POST /api/v1/orders] Transaction failed:', err);
    res.status(500).json({ error: 'Не удалось создать заказ. Попробуйте ещё раз.' });
    return;
  }
  for (const updatedProd of updatedProductsToBroadcast) {
    broadcastEvent('product.updated', updatedProd);
  }

  const createdRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
  const createdOrder = mapOrder(createdRow);

  createOrderNotifications(
    userPhone,
    id,
    orderNumber,
    'created',
    storeRow.name_ru as string,
    storeRow.name_kz as string
  );
  broadcastEvent('order.created', createdOrder);

  res.status(201).json(createdOrder);
});

// 1-click Cancel before 'cooking' with auto-refund (Section 5.7)
app.post('/api/v1/orders/:id/cancel', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }
  const isAdmin = Boolean(extractValidStaffToken(req, 'admin'));
  const userAuth = extractValidUserToken(req);
  if (!isAdmin && (!userAuth || userAuth.phone !== String(row.user_phone))) {
    res.status(401).json({ error: 'Требуется авторизация владельца заказа' });
    return;
  }
  if (row.status !== 'created') {
    res.status(400).json({
      error: 'Заказ уже готовится или в пути — для отмены свяжитесь с поддержкой QALA 24/7',
    });
    return;
  }

  const now = new Date().toISOString();
  const nextCancelledPaymentStatus =
    row.payment_status === 'paid' ? 'refunded' : (row.payment_status as string);
  db.prepare(`UPDATE orders SET status = 'cancelled', payment_status = ?, eta_minutes = 0, updated_at = ? WHERE id = ?`).run(
    nextCancelledPaymentStatus,
    now,
    id
  );

  // Refund bonuses if used
  if (Number(row.bonus_used) > 0 || Number(row.bonus_earned) > 0) {
    const userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(row.user_phone as string) as
      | Record<string, unknown>
      | undefined;
    if (userRow) {
      const restored = Math.max(0, Number(userRow.bonus_balance) + Number(row.bonus_used) - Number(row.bonus_earned));
      db.prepare('UPDATE users SET bonus_balance = ? WHERE phone = ?').run(restored, row.user_phone as string);
    }
  }

  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>);
  createOrderNotifications(
    updated.userPhone,
    updated.id,
    updated.orderNumber,
    'cancelled',
    updated.storeNameRu,
    updated.storeNameKz
  );
  broadcastEvent('order.updated', updated);

  res.json(updated);
});

app.patch('/api/v1/orders/:id/status', (req: Request, res: Response) => {
  const staff = extractValidStaffToken(req, ['admin', 'partner', 'cashier', 'courier']);
  if (!staff) {
    res.status(401).json({ error: 'Требуется авторизация персонала QALA' });
    return;
  }

  const id = String(req.params.id);
  const { status, courierName, courierPhone, courierTransport } = req.body || {};
  const allowed = ['created', 'cooking', 'on_the_way', 'at_door', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Некорректный статус заказа' });
    return;
  }
  if (staff.role === 'courier' && !['on_the_way', 'at_door', 'delivered'].includes(status)) {
    res.status(403).json({ error: 'Курьер может менять статус только на «В пути», «У двери» или «Доставлен»' });
    return;
  }

  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }

  const now = new Date().toISOString();
  let nextCourierName = (row.courier_name as string) || '';
  let nextCourierPhone = (row.courier_phone as string) || '';
  let nextCourierTransport = (row.courier_transport as string) || '';
  let courierLat = row.courier_lat !== null ? Number(row.courier_lat) : Number(row.store_lat);
  let courierLng = row.courier_lng !== null ? Number(row.courier_lng) : Number(row.store_lng);
  let eta = Number(row.eta_minutes);
  let paymentStatus = row.payment_status as string;

  if (status === 'cooking') {
    const customEta = Number(req.body?.etaMinutes);
    eta = Number.isFinite(customEta) && customEta > 0 ? customEta : Math.max(15, eta - 3);
  } else if (status === 'on_the_way') {
    nextCourierName = courierName || nextCourierName || 'Дамир Ахметов';
    nextCourierPhone = courierPhone || nextCourierPhone || '+7 707 812 34 56';
    nextCourierTransport = courierTransport || nextCourierTransport || 'Электробайк QALA #07';
    courierLat = Number(row.store_lat) + (Number(row.client_lat) - Number(row.store_lat)) * 0.2;
    courierLng = Number(row.store_lng) + (Number(row.client_lng) - Number(row.store_lng)) * 0.2;
    eta = 12;
  } else if (status === 'at_door') {
    nextCourierName = courierName || nextCourierName || 'Дамир Ахметов';
    nextCourierPhone = courierPhone || nextCourierPhone || '+7 707 812 34 56';
    nextCourierTransport = courierTransport || nextCourierTransport || 'Электробайк QALA #07';
    courierLat = Number(row.client_lat);
    courierLng = Number(row.client_lng);
    eta = 1;
  } else if (status === 'delivered') {
    courierLat = Number(row.client_lat);
    courierLng = Number(row.client_lng);
    if (paymentStatus === 'pay_on_delivery') {
      paymentStatus = 'paid';
    }
    eta = 0;
  } else if (status === 'cancelled') {
    if (paymentStatus === 'paid') {
      paymentStatus = 'refunded';
    }
    eta = 0;
  }

  db.prepare(`
    UPDATE orders
    SET status = ?, payment_status = ?, courier_name = ?, courier_phone = ?, courier_transport = ?,
        courier_lat = ?, courier_lng = ?, eta_minutes = ?, updated_at = ?
    WHERE id = ?
  `).run(
    status,
    paymentStatus,
    nextCourierName,
    nextCourierPhone,
    nextCourierTransport,
    courierLat,
    courierLng,
    eta,
    now,
    id
  );

  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>);
  createOrderNotifications(
    updated.userPhone,
    updated.id,
    updated.orderNumber,
    status,
    updated.storeNameRu,
    updated.storeNameKz
  );
  broadcastEvent('order.updated', updated);

  if (staff.role === 'partner' || staff.role === 'cashier') {
    res.json(maskOrderForPartner(updated));
    return;
  }
  if (staff.role === 'courier') {
    res.json(maskOrderForCourier(updated));
    return;
  }
  res.json(updated);
});

app.post('/api/v1/orders/:id/location', (req: Request, res: Response) => {
  const staff = extractValidStaffToken(req, ['admin', 'courier']);
  if (!staff) {
    res.status(401).json({ error: 'Требуется авторизация курьера QALA' });
    return;
  }

  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }

  const lat = Number(req.body?.lat ?? row.courier_lat ?? row.store_lat);
  const lng = Number(req.body?.lng ?? row.courier_lng ?? row.store_lng);
  const eta = Number(req.body?.etaMinutes ?? Math.max(2, Number(row.eta_minutes) - 1));
  const now = new Date().toISOString();

  db.prepare('UPDATE orders SET courier_lat = ?, courier_lng = ?, eta_minutes = ?, updated_at = ? WHERE id = ?').run(
    lat,
    lng,
    eta,
    now,
    id
  );

  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>);
  broadcastEvent('order.location', {
    id: updated.id,
    courierLat: updated.courierLat,
    courierLng: updated.courierLng,
    etaMinutes: updated.etaMinutes,
  });

  res.json(staff.role === 'courier' ? maskOrderForCourier(updated) : updated);
});

app.post('/api/v1/orders/:id/rate', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const { ratingStore = 5, ratingCourier = 5, reasons = [], comment = '' } = req.body || {};
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }
  const isAdmin = Boolean(extractValidStaffToken(req, 'admin'));
  const userAuth = extractValidUserToken(req);
  if (!isAdmin && (!userAuth || userAuth.phone !== String(row.user_phone))) {
    res.status(401).json({ error: 'Требуется авторизация владельца заказа' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE orders
    SET rating_store = ?, rating_courier = ?, rating_reasons_json = ?, rating_comment = ?, updated_at = ?
    WHERE id = ?
  `).run(
    Math.min(5, Math.max(1, Number(ratingStore))),
    Math.min(5, Math.max(1, Number(ratingCourier))),
    JSON.stringify(Array.isArray(reasons) ? reasons : []),
    String(comment).slice(0, 1000),
    now,
    id
  );

  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>);
  broadcastEvent('order.updated', updated);
  res.json(updated);
});

// ==================== PARTNER CABINET ====================

app.patch('/api/v1/partner/stores/:slug', (req: Request, res: Response) => {
  if (!extractValidStaffToken(req, ['partner', 'cashier', 'admin'])) {
    res.status(401).json({ error: 'Требуется авторизация партнёра или кассира' });
    return;
  }
  const slug = String(req.params.slug);
  const row = db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заведение не найдено' });
    return;
  }

  const isOpen = req.body?.isOpen !== undefined ? (req.body.isOpen ? 1 : 0) : Number(row.is_open);
  const etaMin = req.body?.etaMin !== undefined ? Number(req.body.etaMin) : Number(row.eta_min);
  const etaMax = req.body?.etaMax !== undefined ? Number(req.body.etaMax) : Number(row.eta_max);
  let legalJson = (row.legal_json as string) || '{}';
  if (req.body?.legalInfo !== undefined && typeof req.body.legalInfo === 'object' && req.body.legalInfo !== null) {
    const incomingLegal = { ...req.body.legalInfo } as Record<string, unknown>;
    if (incomingLegal.kaspiPayUrl !== undefined && !isSafeKaspiPayUrl(String(incomingLegal.kaspiPayUrl))) {
      res.status(400).json({ error: 'Разрешены только официальные ссылки https://pay.kaspi.kz/...' });
      return;
    }
    if (incomingLegal.pendingImage && !isSafeImageValue(String(incomingLegal.pendingImage))) {
      res.status(400).json({ error: 'Некорректный формат изображения обложки' });
      return;
    }
    legalJson = JSON.stringify(incomingLegal);
  }

  db.prepare('UPDATE stores SET is_open = ?, eta_min = ?, eta_max = ?, legal_json = ? WHERE slug = ?').run(
    isOpen,
    etaMin,
    etaMax,
    legalJson,
    slug
  );
  const updated = mapStore(db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown>);
  broadcastEvent('store.updated', updated);
  res.json(updated);
});

app.patch('/api/v1/partner/products/:id', async (req: Request, res: Response) => {
  if (!extractValidStaffToken(req, ['partner', 'cashier', 'admin'])) {
    res.status(401).json({ error: 'Требуется авторизация партнёра или кассира' });
    return;
  }
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Товар не найден' });
    return;
  }

  const modStatus = (row.moderation_status as string) || 'approved';
  const requestedInStock =
    req.body?.inStock !== undefined ? (req.body.inStock ? 1 : 0) : Number(row.in_stock);
  // Anti-cheat: partner cannot enable a product that has not been approved by Super Admin
  const inStock = modStatus === 'approved' ? requestedInStock : 0;
  const price = req.body?.price !== undefined ? Math.max(0, Number(req.body.price)) : Number(row.price);
  const oldPrice =
    req.body?.oldPrice !== undefined
      ? req.body.oldPrice === null
        ? null
        : Math.max(0, Number(req.body.oldPrice))
      : row.old_price !== null
      ? Number(row.old_price)
      : null;
  const nameRu = req.body?.nameRu ?? (row.name_ru as string);
  let nameKz = req.body?.nameKz as string | undefined;
  if (nameKz === undefined || nameKz.trim() === '' || nameKz.trim() === nameRu.trim()) {
    if (req.body?.nameRu !== undefined || String(row.name_kz || '').trim() === String(row.name_ru || '').trim()) {
      nameKz = await translateRuToKz(nameRu);
    } else {
      nameKz = row.name_kz as string;
    }
  }

  let modifiersJson = row.modifiers_json as string;
  if (req.body?.modifiers !== undefined && Array.isArray(req.body.modifiers)) {
    const translatedModifiers = await Promise.all(
      req.body.modifiers.map(async (g: Record<string, unknown>) => {
        const titleRu = String(g.titleRu || '');
        const rawTitleKz = String(g.titleKz || '');
        const titleKz =
          rawTitleKz.trim() && rawTitleKz.trim() !== titleRu.trim()
            ? rawTitleKz
            : await translateRuToKz(titleRu);
        const options = Array.isArray(g.options)
          ? await Promise.all(
              g.options.map(async (o: Record<string, unknown>) => {
                const labelRu = String(o.labelRu || '');
                const rawLabelKz = String(o.labelKz || '');
                const labelKz =
                  rawLabelKz.trim() && rawLabelKz.trim() !== labelRu.trim()
                    ? rawLabelKz
                    : await translateRuToKz(labelRu);
                return { ...o, labelKz };
              })
            )
          : [];
        return { ...g, titleKz, options };
      })
    );
    modifiersJson = JSON.stringify(translatedModifiers);
  }

  const dailyLimit =
    req.body?.dailyLimit !== undefined
      ? req.body.dailyLimit === null || req.body.dailyLimit === ''
        ? null
        : Math.max(0, Number(req.body.dailyLimit))
      : row.daily_limit !== null && row.daily_limit !== undefined
      ? Number(row.daily_limit)
      : null;

  db.prepare(
    'UPDATE products SET in_stock = ?, price = ?, old_price = ?, name_ru = ?, name_kz = ?, modifiers_json = ?, daily_limit = ? WHERE id = ?'
  ).run(inStock, price, oldPrice, nameRu, nameKz, modifiersJson, dailyLimit, id);
  const updated = mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>);
  broadcastEvent('product.updated', updated);
  res.json(updated);
});

app.post('/api/v1/partner/products', async (req: Request, res: Response) => {
  if (!extractValidStaffToken(req, ['partner', 'admin'])) {
    res.status(401).json({ error: 'Требуется авторизация партнёра' });
    return;
  }
  const b = req.body || {};
  const rawImage = String(b.image || '/images/food-pizza.jpg').trim();
  const safeImage = isSafeImageValue(rawImage) ? rawImage : '/images/food-pizza.jpg';
  const id = 'p-' + crypto.randomUUID().slice(0, 8);

  const sectionRu = String(b.sectionRu || 'Новинки').trim();
  const nameRu = String(b.nameRu || 'Новое блюдо').trim();
  const weightRu = String(b.weightRu || '300 г').trim();
  const compositionRu = String(b.compositionRu || 'Фирменный рецепт заведения').trim();

  const [sectionKz, nameKz, weightKz, compositionKz] = await Promise.all([
    b.sectionKz && String(b.sectionKz).trim() && String(b.sectionKz).trim() !== sectionRu
      ? String(b.sectionKz).trim()
      : translateRuToKz(sectionRu),
    b.nameKz && String(b.nameKz).trim() && String(b.nameKz).trim() !== nameRu
      ? String(b.nameKz).trim()
      : translateRuToKz(nameRu),
    b.weightKz && String(b.weightKz).trim() && String(b.weightKz).trim() !== weightRu
      ? String(b.weightKz).trim()
      : translateRuToKz(weightRu),
    b.compositionKz && String(b.compositionKz).trim() && String(b.compositionKz).trim() !== compositionRu
      ? String(b.compositionKz).trim()
      : translateRuToKz(compositionRu),
  ]);

  // New partner dishes start as pending moderation (hidden from storefront until Super Admin approves)
  db.prepare(`
    INSERT INTO products (
      id, store_slug, section_ru, section_kz, name_ru, name_kz,
      weight_ru, weight_kz, composition_ru, composition_kz,
      price, old_price, image, in_stock, is_popular, modifiers_json, moderation_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '[]', 'pending')
  `).run(
    id,
    b.storeSlug || 'dodo-pizza',
    sectionRu,
    sectionKz || 'Жаңалықтар',
    nameRu,
    nameKz || 'Жаңа тағам',
    weightRu,
    weightKz || weightRu,
    compositionRu,
    compositionKz || 'Мекеменің фирмалық рецепті',
    Math.max(0, Number(b.price || 1990)),
    b.oldPrice ? Math.max(0, Number(b.oldPrice)) : null,
    safeImage
  );
  const created = mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>);
  res.status(201).json(created);
});

app.post('/api/v1/translate', async (req: Request, res: Response) => {
  const texts = Array.isArray(req.body?.texts)
    ? req.body.texts.slice(0, 30).map((t: unknown) => String(t || ''))
    : req.body?.text
    ? [String(req.body.text)]
    : [];
  const translations = await Promise.all(texts.map((t: string) => translateRuToKz(t)));
  res.json({ translations });
});

// ==================== COURIER MODULE ====================

app.get('/api/v1/courier/summary', (req: Request, res: Response) => {
  if (!extractValidStaffToken(req, ['courier', 'admin'])) {
    res.status(401).json({ error: 'Требуется авторизация курьера QALA' });
    return;
  }
  const storeSlug = String(req.query?.storeSlug || '').trim();
  const allOrders = (db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as Record<string, unknown>[])
    .map(mapOrder)
    .filter((o) => o.fulfillmentType !== 'pickup')
    .filter((o) => !storeSlug || o.storeSlug === storeSlug);

  const available = allOrders
    .filter((o) => (o.status === 'cooking' || o.status === 'created') && !o.courierId)
    .map(maskOrderForCourier);
  const active = allOrders
    .filter(
      (o) =>
        o.status === 'on_the_way' ||
        o.status === 'at_door' ||
        ((o.status === 'cooking' || o.status === 'created') && Boolean(o.courierId))
    )
    .map(maskOrderForCourier);
  const completed = allOrders.filter((o) => o.status === 'delivered').map(maskOrderForCourier);
  const earningsTotal = completed.reduce((acc, o) => acc + Math.max(650, o.deliveryFee + 450), 0);

  res.json({
    courierProfile: {
      id: 'cour-1',
      name: 'Курьер заведения',
      phone: '+7 707 812 34 56',
      transport: 'Авто / Байк заведения',
      rating: 4.96,
      city: 'Абай',
    },
    available,
    active,
    completed,
    earningsTotal,
    completedCount: completed.length,
  });
});

app.post('/api/v1/courier/orders/:id/accept', (req: Request, res: Response) => {
  if (!extractValidStaffToken(req, ['courier', 'admin'])) {
    res.status(401).json({ error: 'Требуется авторизация курьера QALA' });
    return;
  }
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }
  const now = new Date().toISOString();
  const courierId = String(req.body?.courierId || 'cour-1');
  const courierName = String(req.body?.courierName || 'Дамир Ахметов');
  const courierPhone = String(req.body?.courierPhone || '+7 707 812 34 56');
  const courierTransport = String(req.body?.courierTransport || 'Электровелосипед QALA #07');

  db.prepare(`
    UPDATE orders
    SET courier_id = ?, courier_name = ?, courier_phone = ?, courier_transport = ?, updated_at = ?
    WHERE id = ?
  `).run(courierId, courierName, courierPhone, courierTransport, now, id);

  const updated = maskOrderForCourier(
    mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>)
  );
  broadcastEvent('order.updated', updated);
  res.json(updated);
});

app.post('/api/v1/orders/:id/proof-photo', (req: Request, res: Response) => {
  const staff = extractValidStaffToken(req, ['partner', 'cashier', 'courier', 'admin']);
  if (!staff) {
    res.status(401).json({ error: 'Требуется авторизация персонала QALA' });
    return;
  }
  const id = String(req.params.id);
  const photo = String(req.body?.proofPhoto || '').trim();
  if (!photo || !isSafeImageValue(photo)) {
    res.status(400).json({ error: 'Прикрепите корректное изображение (PNG/JPEG/WebP или HTTPS)' });
    return;
  }
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare('UPDATE orders SET proof_photo = ?, updated_at = ? WHERE id = ?').run(photo, now, id);
  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>);
  broadcastEvent('order.updated', updated);
  if (staff.role === 'partner' || staff.role === 'cashier') {
    res.json(maskOrderForPartner(updated));
    return;
  }
  if (staff.role === 'courier') {
    res.json(maskOrderForCourier(updated));
    return;
  }
  res.json(updated);
});

app.post('/api/v1/orders/:id/verify-payment', (req: Request, res: Response) => {
  const staff = extractValidStaffToken(req, ['partner', 'cashier', 'admin']);
  if (!staff) {
    res.status(401).json({ error: 'Требуется авторизация партнёра или кассира' });
    return;
  }
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заказ не найден' });
    return;
  }
  const now = new Date().toISOString();
  const nextStatus = row.status === 'created' ? 'cooking' : String(row.status);
  db.prepare("UPDATE orders SET payment_status = 'paid', status = ?, updated_at = ? WHERE id = ?").run(
    nextStatus,
    now,
    id
  );
  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>);
  createOrderNotifications(
    updated.userPhone,
    updated.id,
    updated.orderNumber,
    'cooking',
    updated.storeNameRu,
    updated.storeNameKz
  );
  broadcastEvent('order.updated', updated);
  res.json(staff.role === 'admin' ? updated : maskOrderForPartner(updated));
});

app.post('/api/v1/courier/sos', (req: Request, res: Response) => {
  if (!extractValidStaffToken(req, ['courier', 'partner', 'admin'])) {
    res.status(401).json({ error: 'Требуется авторизация курьера QALA' });
    return;
  }
  const { orderNumber = '', reason = 'Требуется помощь', courierName = 'Курьер QALA', courierPhone = '' } = req.body || {};
  const id = 'sos-' + crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO leads (id, lead_type, name, phone, city, extra, comment, status, created_at)
    VALUES (?, 'courier_sos', ?, ?, 'Абай', ?, ?, 'new', ?)
  `).run(
    id,
    String(courierName),
    String(courierPhone || '+7 707 812 34 56'),
    String(orderNumber || 'Смена'),
    `[SOS курьера] ${String(reason)}`,
    now
  );
  const created = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  broadcastEvent('lead.created', created);
  res.status(201).json(created);
});

app.post('/api/v1/partner/anti-sleep-alert', (req: Request, res: Response) => {
  if (!extractValidStaffToken(req, ['partner', 'cashier', 'admin'])) {
    res.status(401).json({ error: 'Требуется авторизация партнёра или кассира' });
    return;
  }
  const { storeName = 'Заведение', storeSlug = '', orderNumber = '', minutes = 5 } = req.body || {};
  const tag = `[Анти-сон] Заказ ${String(orderNumber)} не принят уже ${Number(minutes)} мин`;
  const existing = db
    .prepare("SELECT id FROM leads WHERE lead_type = 'partner_support' AND extra = ? AND comment LIKE ?")
    .get(String(storeSlug || storeName), `%${String(orderNumber)}%`) as { id: string } | undefined;
  if (existing) {
    res.json({ ok: true, id: existing.id, deduplicated: true });
    return;
  }
  const id = 'sleep-' + crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO leads (id, lead_type, name, phone, city, extra, comment, status, created_at)
    VALUES (?, 'partner_support', ?, 'Авто-мониторинг', 'Абай', ?, ?, 'new', ?)
  `).run(id, String(storeName), String(storeSlug || storeName), tag, now);
  const created = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  broadcastEvent('lead.created', created);
  res.status(201).json(created);
});

// ==================== LEADS & SUPER ADMIN ====================

app.post('/api/v1/leads', (req: Request, res: Response) => {
  const { leadType = 'partner', name = '', phone = '', city = 'Абай', extra = '', comment = '' } = req.body || {};
  if (!name.trim() || !phone.trim()) {
    res.status(400).json({ error: 'Заполните имя/название и номер телефона' });
    return;
  }
  const id = 'lead-' + crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO leads (id, lead_type, name, phone, city, extra, comment, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?)
  `).run(id, leadType, name.trim(), phone.trim(), city, extra, comment, now);

  const created = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  broadcastEvent('lead.created', created);
  res.status(201).json(created);
});

app.get('/api/v1/admin/dashboard', (_req: Request, res: Response) => {
  const cities = (db.prepare('SELECT * FROM cities ORDER BY is_active DESC').all() as Record<string, unknown>[]).map(mapCity);
  const stores = (db.prepare('SELECT * FROM stores').all() as Record<string, unknown>[]).map(mapStore);
  const orders = (db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(mapOrder);
  const promocodes = db.prepare('SELECT * FROM promocodes ORDER BY code ASC').all();
  const banners = db.prepare('SELECT * FROM banners ORDER BY sort_order ASC').all();
  const users = (db.prepare('SELECT * FROM users ORDER BY created_at DESC').all() as Record<string, unknown>[]).map((u) => ({
    id: u.id,
    phone: u.phone,
    fullName: u.full_name,
    qalaPlusActive: Boolean(u.qala_plus_active),
    bonusBalance: Number(u.bonus_balance),
    createdAt: u.created_at,
  }));
  const leads = db.prepare('SELECT * FROM leads ORDER BY created_at DESC').all();
  const whatsappLogs = db
    .prepare("SELECT * FROM notifications WHERE channel IN ('whatsapp', 'sms') ORDER BY created_at DESC LIMIT 25")
    .all();

  const paidOrders = orders.filter((o) => o.status !== 'cancelled');
  const gmv = paidOrders.reduce((acc, o) => acc + o.total, 0);
  const qalaPlusSubscribers = users.filter((u) => u.qalaPlusActive).length;

  let analytics = {
    topCategories: [] as { target: string; count: number }[],
    topStores: [] as { target: string; count: number }[],
    emptySearches: [] as { target: string; count: number }[],
    funnel: { categoryViews: 0, storeViews: 0, cartAdds: 0, checkoutStarts: 0 },
  };
  try {
    const topCategories = db
      .prepare(
        "SELECT target, COUNT(*) as count FROM analytics_events WHERE event_type = 'category_view' AND target != '' GROUP BY target ORDER BY count DESC LIMIT 6"
      )
      .all() as { target: string; count: number }[];
    const topStores = db
      .prepare(
        "SELECT target, COUNT(*) as count FROM analytics_events WHERE event_type = 'store_view' AND target != '' GROUP BY target ORDER BY count DESC LIMIT 6"
      )
      .all() as { target: string; count: number }[];
    const emptySearches = db
      .prepare(
        "SELECT target, COUNT(*) as count FROM analytics_events WHERE event_type = 'empty_search' AND target != '' GROUP BY target ORDER BY count DESC LIMIT 8"
      )
      .all() as { target: string; count: number }[];
    const countType = (t: string) =>
      ((db.prepare('SELECT COUNT(*) as c FROM analytics_events WHERE event_type = ?').get(t) as { c: number } | undefined)
        ?.c || 0);
    analytics = {
      topCategories,
      topStores,
      emptySearches,
      funnel: {
        categoryViews: countType('category_view'),
        storeViews: countType('store_view'),
        cartAdds: countType('cart_add'),
        checkoutStarts: countType('checkout_start'),
      },
    };
  } catch {
    // ignore analytics read errors
  }

  const pendingProducts = (
    db.prepare("SELECT * FROM products WHERE moderation_status = 'pending'").all() as Record<string, unknown>[]
  ).map(mapProduct);

  res.json({
    metrics: {
      gmv,
      totalOrders: orders.length,
      activeOrders: orders.filter((o) => ['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status)).length,
      storesCount: stores.length,
      usersCount: users.length,
      qalaPlusSubscribers,
      newLeadsCount: (leads as { status: string }[]).filter((l) => l.status === 'new').length,
    },
    cities,
    stores,
    orders,
    pendingProducts,
    promocodes,
    banners,
    users,
    leads,
    whatsappLogs,
    analytics,
  });
});

app.patch('/api/v1/admin/products/:id/moderate', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const action = req.body?.action === 'reject' ? 'reject' : 'approve';
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Товар не найден' });
    return;
  }
  if (action === 'approve') {
    db.prepare("UPDATE products SET moderation_status = 'approved', in_stock = 1 WHERE id = ?").run(id);
  } else {
    db.prepare("UPDATE products SET moderation_status = 'rejected', in_stock = 0 WHERE id = ?").run(id);
  }
  const updated = mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>);
  broadcastEvent('product.updated', updated);
  res.json(updated);
});

app.patch('/api/v1/admin/cities/:slug', (req: Request, res: Response) => {
  const slug = String(req.params.slug);
  const row = db.prepare('SELECT * FROM cities WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Город не найден' });
    return;
  }

  const isActive = req.body?.isActive !== undefined ? (req.body.isActive ? 1 : 0) : Number(row.is_active);
  const baseFee = req.body?.baseDeliveryFee !== undefined ? Number(req.body.baseDeliveryFee) : Number(row.base_delivery_fee);
  const freeFrom = req.body?.freeDeliveryFrom !== undefined ? Number(req.body.freeDeliveryFrom) : Number(row.free_delivery_from);
  const serviceFee = req.body?.serviceFee !== undefined ? Number(req.body.serviceFee) : Number(row.service_fee);
  const commissionPct = req.body?.commissionPct !== undefined ? Number(req.body.commissionPct) : Number(row.commission_pct);

  db.prepare(`
    UPDATE cities
    SET is_active = ?, base_delivery_fee = ?, free_delivery_from = ?, service_fee = ?, commission_pct = ?
    WHERE slug = ?
  `).run(isActive, baseFee, freeFrom, serviceFee, commissionPct, slug);

  const updated = mapCity(db.prepare('SELECT * FROM cities WHERE slug = ?').get(slug) as Record<string, unknown>);
  res.json(updated);
});

app.post('/api/v1/admin/promocodes', (req: Request, res: Response) => {
  const b = req.body || {};
  const code = String(b.code || '').trim().toUpperCase();
  if (!code) {
    res.status(400).json({ error: 'Укажите код' });
    return;
  }
  db.prepare(`
    INSERT INTO promocodes (code, type, value, min_order, description_ru, description_kz, is_active, usage_count)
    VALUES (?, ?, ?, ?, ?, ?, 1, 0)
    ON CONFLICT(code) DO UPDATE SET
      type = excluded.type,
      value = excluded.value,
      min_order = excluded.min_order,
      description_ru = excluded.description_ru,
      description_kz = excluded.description_kz,
      is_active = 1
  `).run(
    code,
    b.type || 'percent',
    Number(b.value || 15),
    Number(b.minOrder || 2000),
    b.descriptionRu || `Скидка по промокоду ${code}`,
    b.descriptionKz || `${code} промокоды бойынша жеңілдік`
  );
  res.status(201).json(db.prepare('SELECT * FROM promocodes WHERE code = ?').get(code));
});

app.patch('/api/v1/admin/promocodes/:code', (req: Request, res: Response) => {
  const code = String(req.params.code).toUpperCase();
  const isActive = req.body?.isActive ? 1 : 0;
  db.prepare('UPDATE promocodes SET is_active = ? WHERE code = ?').run(isActive, code);
  res.json(db.prepare('SELECT * FROM promocodes WHERE code = ?').get(code));
});

app.patch('/api/v1/admin/banners/:id', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const b = req.body || {};
  const row = db.prepare('SELECT * FROM banners WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Баннер не найден' });
    return;
  }
  db.prepare(`
    UPDATE banners
    SET title_ru = ?, title_kz = ?, subtitle_ru = ?, subtitle_kz = ?, promo_code = ?, is_active = ?
    WHERE id = ?
  `).run(
    String(b.titleRu ?? row.title_ru),
    String(b.titleKz ?? row.title_kz),
    String(b.subtitleRu ?? row.subtitle_ru),
    String(b.subtitleKz ?? row.subtitle_kz),
    String(b.promoCode ?? row.promo_code),
    b.isActive !== undefined ? (b.isActive ? 1 : 0) : Number(row.is_active),
    id
  );
  invalidateCatalogCache();
  res.json(db.prepare('SELECT * FROM banners WHERE id = ?').get(id));
});

app.patch('/api/v1/admin/users/:id', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Пользователь не найден' });
    return;
  }
  const b = req.body || {};
  const bonusBalance =
    b.bonusBalance !== undefined ? Math.max(0, Number(b.bonusBalance)) : Number(row.bonus_balance);
  const qalaPlusActive =
    b.qalaPlusActive !== undefined ? (b.qalaPlusActive ? 1 : 0) : Number(row.qala_plus_active);
  db.prepare('UPDATE users SET bonus_balance = ?, qala_plus_active = ? WHERE id = ?').run(
    bonusBalance,
    qalaPlusActive,
    id
  );
  res.json({ id, bonusBalance, qalaPlusActive: Boolean(qalaPlusActive) });
});

app.post('/api/v1/admin/stores', async (req: Request, res: Response) => {
  const b = req.body || {};
  const nameRu = String(b.nameRu || '').trim();
  if (!nameRu) {
    res.status(400).json({ error: 'Укажите название заведения' });
    return;
  }
  const slug =
    String(b.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-') || `store-${crypto.randomUUID().slice(0, 6)}`;
  const categorySlug = String(b.categorySlug || 'restaurants');
  const descriptionRu = String(b.descriptionRu || 'Быстрая доставка по г. Абай');
  const cuisineRu = String(b.cuisineRu || 'Доставка');
  const addressRu = String(b.addressRu || 'г. Абай, центр');

  const [nameKz, descriptionKz, cuisineKz, addressKz] = await Promise.all([
    b.nameKz ? String(b.nameKz).trim() : translateRuToKz(nameRu),
    b.descriptionKz ? String(b.descriptionKz).trim() : translateRuToKz(descriptionRu),
    b.cuisineKz ? String(b.cuisineKz).trim() : translateRuToKz(cuisineRu),
    b.addressKz ? String(b.addressKz).trim() : translateRuToKz(addressRu),
  ]);

  const initialLegal: Record<string, unknown> = {};
  if (b.ownerPhone) initialLegal.ownerPhone = normalizePhone(String(b.ownerPhone));
  if (b.ownerName) initialLegal.ownerName = String(b.ownerName).trim().slice(0, 120);
  if (b.partnerPin) initialLegal.partnerPin = String(b.partnerPin).trim().slice(0, 32);
  if (b.cashierPin) initialLegal.cashierPin = String(b.cashierPin).trim().slice(0, 32);
  initialLegal.tariffMode = b.tariffMode === 'pilot_free' ? 'pilot_free' : 'paid';
  if (initialLegal.tariffMode === 'pilot_free') {
    const plus30 = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    initialLegal.pilotFreeUntil = typeof b.pilotFreeUntil === 'string' && b.pilotFreeUntil.trim() ? b.pilotFreeUntil.trim() : plus30;
  }
  initialLegal.commissionPct = Number.isFinite(Number(b.commissionPct)) ? Math.max(0, Math.min(50, Number(b.commissionPct))) : 10;
  initialLegal.monthlySubscriptionFee = Number.isFinite(Number(b.monthlySubscriptionFee))
    ? Math.max(0, Number(b.monthlySubscriptionFee))
    : 0;
  initialLegal.billingStatus = 'paid';
  initialLegal.isBlocked = false;

  db.prepare(`
    INSERT INTO stores (
      slug, city_slug, category_slug, name_ru, name_kz,
      description_ru, description_kz, cuisine_ru, cuisine_kz,
      image, rating, reviews_count, eta_min, eta_max,
      delivery_fee, free_delivery_from, min_order, working_hours,
      is_open, opens_at, lat, lng, address_ru, address_kz,
      tags_json, has_discount, discount_label_ru, discount_label_kz, legal_json
    ) VALUES (?, 'abay', ?, ?, ?, ?, ?, ?, ?, ?, 4.9, 1, 20, 35, 0, 0, 1500, '09:00–23:00', 1, '09:00', 49.635, 72.858, ?, ?, '[]', 0, '', '', ?)
  `).run(
    slug,
    categorySlug,
    nameRu,
    nameKz || nameRu,
    descriptionRu,
    descriptionKz || 'Абай қ. бойынша жылдам жеткізу',
    cuisineRu,
    cuisineKz || 'Жеткізу',
    isSafeImageValue(String(b.image || '')) ? String(b.image).trim() : '/images/food-pizza.jpg',
    addressRu,
    addressKz || 'Абай қ., орталық',
    JSON.stringify(initialLegal)
  );
  const created = mapStore(db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown>);
  invalidateCatalogCache();
  res.status(201).json(created);
});

app.patch('/api/v1/admin/stores/:slug/billing', (req: Request, res: Response) => {
  const slug = String(req.params.slug);
  const row = db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заведение не найдено' });
    return;
  }
  let legal: Record<string, unknown> = {};
  try {
    legal = JSON.parse((row.legal_json as string) || '{}');
  } catch {
    legal = {};
  }
  const b = req.body || {};
  if (b.isBlocked !== undefined) legal.isBlocked = Boolean(b.isBlocked);
  if (b.blockedReason !== undefined) legal.blockedReason = String(b.blockedReason || '').trim().slice(0, 200);
  if (b.tariffMode === 'pilot_free' || b.tariffMode === 'paid') legal.tariffMode = b.tariffMode;
  if (b.pilotFreeUntil !== undefined) legal.pilotFreeUntil = String(b.pilotFreeUntil || '').trim().slice(0, 20);
  if (b.commissionPct !== undefined && Number.isFinite(Number(b.commissionPct))) {
    legal.commissionPct = Math.max(0, Math.min(50, Number(b.commissionPct)));
  }
  if (b.monthlySubscriptionFee !== undefined && Number.isFinite(Number(b.monthlySubscriptionFee))) {
    legal.monthlySubscriptionFee = Math.max(0, Number(b.monthlySubscriptionFee));
  }
  if (b.billingStatus === 'paid' || b.billingStatus === 'due' || b.billingStatus === 'overdue') {
    legal.billingStatus = b.billingStatus;
    if (b.billingStatus === 'paid') {
      legal.lastPaidAt = new Date().toISOString();
      legal.isBlocked = false;
      legal.blockedReason = '';
    }
  }
  if (b.topPinned !== undefined) legal.topPinned = Boolean(b.topPinned);
  if (b.topPinnedUntil !== undefined) legal.topPinnedUntil = String(b.topPinnedUntil || '').trim().slice(0, 20);
  if (b.ownerPhone !== undefined) {
    const cleaned = String(b.ownerPhone || '').trim();
    legal.ownerPhone = cleaned ? normalizePhone(cleaned) : '';
  }
  if (b.ownerName !== undefined) legal.ownerName = String(b.ownerName || '').trim().slice(0, 120);
  if (b.partnerPin !== undefined) legal.partnerPin = String(b.partnerPin || '').trim().slice(0, 32);
  if (b.cashierPin !== undefined) legal.cashierPin = String(b.cashierPin || '').trim().slice(0, 32);

  db.prepare('UPDATE stores SET legal_json = ? WHERE slug = ?').run(JSON.stringify(legal), slug);
  const updated = mapStore(db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown>);
  invalidateCatalogCache();
  broadcastEvent('store.updated', updated);
  res.json(updated);
});

app.patch('/api/v1/admin/stores/:slug', (req: Request, res: Response) => {
  const slug = String(req.params.slug);
  const row = db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заведение не найдено' });
    return;
  }
  const image = req.body?.image !== undefined ? String(req.body.image).trim() : String(row.image);
  if (!image || !isSafeImageValue(image)) {
    res.status(400).json({ error: 'Допустимы только безопасные изображения (JPG, PNG, WebP, GIF или HTTPS URL)' });
    return;
  }
  db.prepare('UPDATE stores SET image = ? WHERE slug = ?').run(image, slug);
  const updated = mapStore(db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown>);
  broadcastEvent('store.updated', updated);
  res.json(updated);
});

app.patch('/api/v1/admin/stores/:slug/moderate-image', (req: Request, res: Response) => {
  const slug = String(req.params.slug);
  const row = db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Заведение не найдено' });
    return;
  }
  const action = String(req.body?.action || '');
  if (action !== 'approve' && action !== 'reject') {
    res.status(400).json({ error: 'action must be approve or reject' });
    return;
  }
  let legal: Record<string, unknown> = {};
  try {
    legal = JSON.parse((row.legal_json as string) || '{}');
  } catch {
    legal = {};
  }
  const pendingImage = typeof legal.pendingImage === 'string' ? legal.pendingImage.trim() : '';
  const nextImage = action === 'approve' && pendingImage ? pendingImage : String(row.image);
  delete legal.pendingImage;
  db.prepare('UPDATE stores SET image = ?, legal_json = ? WHERE slug = ?').run(
    nextImage,
    JSON.stringify(legal),
    slug
  );
  const updated = mapStore(db.prepare('SELECT * FROM stores WHERE slug = ?').get(slug) as Record<string, unknown>);
  broadcastEvent('store.updated', updated);
  res.json(updated);
});

// ==================== REAL-TIME COURIER GPS TELEMETRY LOOP (every 5 sec per Section 8) ====================
setInterval(() => {
  const inTransit = db
    .prepare("SELECT * FROM orders WHERE status = 'on_the_way'")
    .all() as Record<string, unknown>[];

  for (const row of inTransit) {
    const curLat = Number(row.courier_lat ?? row.store_lat);
    const curLng = Number(row.courier_lng ?? row.store_lng);
    const targetLat = Number(row.client_lat);
    const targetLng = Number(row.client_lng);

    const dLat = targetLat - curLat;
    const dLng = targetLng - curLng;
    const dist = Math.hypot(dLat, dLng);

    if (dist < 0.00045) {
      // Arrived at door!
      const now = new Date().toISOString();
      db.prepare("UPDATE orders SET status = 'at_door', courier_lat = ?, courier_lng = ?, eta_minutes = 1, updated_at = ? WHERE id = ?").run(
        targetLat,
        targetLng,
        now,
        row.id as string
      );
      const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(row.id as string) as Record<string, unknown>);
      createOrderNotifications(
        updated.userPhone,
        updated.id,
        updated.orderNumber,
        'at_door',
        updated.storeNameRu,
        updated.storeNameKz
      );
      broadcastEvent('order.updated', updated);
    } else {
      // Move 22% closer every 5 seconds
      const nextLat = Number((curLat + dLat * 0.22).toFixed(6));
      const nextLng = Number((curLng + dLng * 0.22).toFixed(6));
      const nextEta = Math.max(2, Number(row.eta_minutes) - 2);
      const now = new Date().toISOString();
      db.prepare('UPDATE orders SET courier_lat = ?, courier_lng = ?, eta_minutes = ?, updated_at = ? WHERE id = ?').run(
        nextLat,
        nextLng,
        nextEta,
        now,
        row.id as string
      );
      broadcastEvent('order.location', {
        id: row.id as string,
        courierLat: nextLat,
        courierLng: nextLng,
        etaMinutes: nextEta,
      });
    }
  }
}, 5000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[QALA API] REST + WebSocket running on http://localhost:${PORT}`);
  console.log(`[QALA API] Swagger UI available at http://localhost:${PORT}/api/docs`);
});
