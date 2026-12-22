import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import {
  BASE_CATALOG_MAP,
  SERVER_PROMO_CONFIG,
  getDefaultSizes,
  isPromoActiveNow,
  type ServerProductRecord,
} from './server/catalogData.ts';
import {
  createRateLimiter,
  hashPassword,
  issueCaptchaChallenge,
  safeEqual,
  sanitizeHexColor,
  sanitizeImageUrl,
  sanitizePhone,
  sanitizeText,
  slugifyId,
  verifyCaptchaChallenge,
  verifyMetaWebhookSignature,
  verifyPassword,
} from './server/security.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Confined server-side data store outside public/
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

interface StoreSchema {
  adminPasswordHash: string | null;
  customProducts: ServerProductRecord[];
}

function readStore(): StoreSchema {
  try {
    if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid store path');
    }
    if (!fs.existsSync(STORE_PATH)) {
      return { adminPasswordHash: null, customProducts: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    return {
      adminPasswordHash:
        typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
      customProducts: Array.isArray(parsed.customProducts)
        ? parsed.customProducts
        : [],
    };
  } catch {
    return { adminPasswordHash: null, customProducts: [] };
  }
}

function writeStore(next: StoreSchema): void {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = path.resolve(
    DATA_DIR,
    `.store.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  fs.writeFileSync(tempPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tempPath, STORE_PATH);
}

// In-memory admin sessions (never stored in localStorage on client)
const adminSessions = new Map<string, number>();
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function createSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function isAdminAuthenticated(req: Request): boolean {
  const token = extractBearerToken(req);
  if (!token) return false;
  const exp = adminSessions.get(token);
  if (!exp || Date.now() > exp) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function getAllowedOrigins(req: Request): Set<string> {
  const origins = new Set<string>();
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // Ignore invalid APP_URL
    }
  }
  const extra = process.env.ALLOWED_ORIGINS?.trim();
  if (extra) {
    for (const item of extra.split(',')) {
      const cleaned = item.trim();
      if (!cleaned) continue;
      try {
        origins.add(new URL(cleaned).origin);
      } catch {
        // Ignore invalid origin entries
      }
    }
  }
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof host === 'string' && host.trim()) {
    const cleanHost = host.split(',')[0].trim();
    const proto =
      typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0].trim()
        : req.protocol || 'https';
    origins.add(`${proto}://${cleanHost}`);
    if (!IS_PROD) {
      origins.add(`http://${cleanHost}`);
    }
  }
  return origins;
}

const VALID_SIZES = new Set(['M', 'L', 'XL', '2XL', '3XL', '4XL']);
const VALID_CATEGORIES = new Set(['Typography', 'Illustration', 'Scripture']);

const generalLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const captchaLimiter = createRateLimiter({ windowMs: 5 * 60_000, max: 40 });
const orderLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 12,
  message: 'Order limit reached. Please try again shortly or message us on WhatsApp.',
});
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 6,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
});
const adminLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 60 });

function formatWaNumber(raw: string | undefined): string {
  if (!raw) return '';
  return raw.replace(/[^\d]/g, '');
}

async function sendViaWhatsAppCloudApi(params: {
  orderRef: string;
  customerName: string;
  customerPhone: string;
  fulfillment: 'delivery' | 'pickup';
  location: string;
  itemsSummary: string;
  totalFormatted: string;
  paymentRefNote: string;
}): Promise<'sent' | 'fallback'> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const recipient = formatWaNumber(process.env.WHATSAPP_RECIPIENT_NUMBER?.trim());
  const templateName =
    process.env.WHATSAPP_TEMPLATE_NAME?.trim() || 'yahweh_order_notification';
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG?.trim() || 'en_US';

  if (!accessToken || !phoneNumberId || !recipient) {
    return 'fallback';
  }

  // Strictly fixed Meta Graph API endpoint — no user-controlled URL
  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(
    phoneNumberId
  )}/messages`;

  const body = {
    messaging_product: 'whatsapp',
    to: recipient,
    type: 'template',
    template: {
      name: templateName,
      language: { code: templateLang },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: params.orderRef },
            { type: 'text', text: params.customerName },
            { type: 'text', text: params.customerPhone },
            {
              type: 'text',
              text:
                params.fulfillment === 'delivery'
                  ? `Delivery — ${params.location}`
                  : 'Pick Up',
            },
            { type: 'text', text: params.itemsSummary.slice(0, 900) },
            { type: 'text', text: params.totalFormatted },
            { type: 'text', text: params.paymentRefNote || 'Pending MoMo transfer' },
          ],
        },
      ],
    },
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return response.ok ? 'sent' : 'fallback';
  } catch {
    // Never log tokens, headers, or raw Meta responses containing PII
    return 'fallback';
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Global security headers (CSP preserves AI Studio preview iframe while blocking untrusted framing)
  app.use((req, res, next) => {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()'
    );
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https:",
        "media-src 'self' data: https:",
        "connect-src 'self' https://graph.facebook.com",
        "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.run.app",
      ].join('; ')
    );

    // Restrict CORS strictly to configured / same-origin domains (never '*')
    const origin = req.headers.origin;
    if (typeof origin === 'string' && origin.length > 0) {
      const allowed = getAllowedOrigins(req);
      if (allowed.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader(
          'Access-Control-Allow-Methods',
          'GET, POST, DELETE, OPTIONS'
        );
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization'
        );
      } else if (req.path.startsWith('/api/')) {
        if (req.method === 'OPTIONS') {
          res.status(403).end();
          return;
        }
        res.status(403).json({ error: 'Origin not allowed.' });
        return;
      }
    }

    if (req.method === 'OPTIONS' && req.path.startsWith('/api/')) {
      res.status(204).end();
      return;
    }

    next();
  });

  // Rate limit API traffic
  app.use('/api', generalLimiter);

  // Meta WhatsApp webhook — MUST use raw body buffer before express.json()
  app.get('/api/webhooks/whatsapp', (req: Request, res: Response) => {
    const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
    const token =
      typeof req.query['hub.verify_token'] === 'string'
        ? req.query['hub.verify_token']
        : '';
    const challenge =
      typeof req.query['hub.challenge'] === 'string'
        ? req.query['hub.challenge']
        : '';
    const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() || '';

    if (mode === 'subscribe' && verifyToken && safeEqual(token, verifyToken)) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }
    res.status(403).json({ error: 'Verification failed.' });
  });

  app.post(
    '/api/webhooks/whatsapp',
    express.raw({ type: 'application/json', limit: '64kb' }),
    (req: Request, res: Response) => {
      const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
      const signature =
        typeof req.headers['x-hub-signature-256'] === 'string'
          ? req.headers['x-hub-signature-256']
          : undefined;
      const rawBody = Buffer.isBuffer(req.body) ? req.body : undefined;

      if (!verifyMetaWebhookSignature(rawBody, signature, appSecret)) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }

      // Acknowledge valid webhook promptly without logging sensitive payload fields
      res.status(200).json({ received: true });
    }
  );

  // JSON parsing with strict body size caps for remaining API routes
  app.use('/api/orders', express.json({ limit: '24kb' }));
  app.use('/api/admin', express.json({ limit: '16kb' }));
  app.use('/api', express.json({ limit: '8kb' }));

  // Health check (no version/env leakage)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Public custom catalog designs added via Stock Studio
  app.get('/api/catalog', (_req: Request, res: Response) => {
    const store = readStore();
    res.json({
      customProducts: store.customProducts,
      promoActive: isPromoActiveNow(),
    });
  });

  // Signed math CAPTCHA endpoint
  app.get('/api/captcha', captchaLimiter, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(issueCaptchaChallenge());
  });

  // Secure order submission endpoint (recalculates prices server-side + sends via WhatsApp Cloud API)
  app.post('/api/orders', orderLimiter, async (req: Request, res: Response) => {
    try {
      const payload = req.body as Record<string, unknown>;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'Invalid order request.' });
        return;
      }

      // Honeypot bot check (hidden field must stay empty)
      if (
        typeof payload.companyWebsite === 'string' &&
        payload.companyWebsite.trim().length > 0
      ) {
        res.status(400).json({ error: 'Unable to process order.' });
        return;
      }

      // Privacy consent required
      if (payload.consentAccepted !== true) {
        res.status(400).json({
          error: 'Please accept the privacy notice before placing your order.',
        });
        return;
      }

      // Server-verified CAPTCHA check
      if (!verifyCaptchaChallenge(payload.captchaToken, payload.captchaAnswer)) {
        res.status(400).json({
          error: 'Verification check failed. Please solve the new math question.',
        });
        return;
      }

      const customerName = sanitizeText(payload.customerName, 80);
      const customerPhone = sanitizePhone(payload.customerPhone);
      const fulfillment =
        payload.fulfillment === 'pickup' ? 'pickup' : payload.fulfillment === 'delivery' ? 'delivery' : null;
      const location = sanitizeText(payload.location, 180);
      const paymentRefNote = sanitizeText(payload.paymentRefNote, 120);

      if (customerName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!customerPhone) {
        res.status(400).json({ error: 'Please enter a valid phone number.' });
        return;
      }
      if (!fulfillment) {
        res.status(400).json({ error: 'Please choose delivery or pick up.' });
        return;
      }
      if (fulfillment === 'delivery' && location.length < 3) {
        res.status(400).json({ error: 'Please provide your delivery location.' });
        return;
      }

      const rawItems = Array.isArray(payload.items) ? payload.items : [];
      if (rawItems.length === 0 || rawItems.length > 40) {
        res.status(400).json({ error: 'Your cart must contain between 1 and 40 line items.' });
        return;
      }

      const store = readStore();
      const promoActive = isPromoActiveNow();
      const customMap = new Map(store.customProducts.map((p) => [p.id, p]));

      const verifiedItems: Array<{
        productId: string;
        name: string;
        color: string;
        size: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];

      let grandTotal = 0;
      let totalQuantity = 0;

      for (const entry of rawItems) {
        if (!entry || typeof entry !== 'object') {
          res.status(400).json({ error: 'Invalid cart item.' });
          return;
        }
        const item = entry as Record<string, unknown>;
        const productId = sanitizeText(item.productId, 80);
        const color = sanitizeText(item.color, 40) || 'Black';
        const size = sanitizeText(item.size, 8);
        const qty = Number(item.quantity);

        if (!VALID_SIZES.has(size)) {
          res.status(400).json({ error: 'Invalid shirt size selected.' });
          return;
        }
        if (!Number.isInteger(qty) || qty < 1 || qty > 500) {
          res.status(400).json({ error: 'Item quantity must be between 1 and 500.' });
          return;
        }

        // Lookup authoritative price on server — ignore any client price!
        const base = BASE_CATALOG_MAP[productId];
        const custom = customMap.get(productId);
        const authoritative = base || custom;
        if (!authoritative) {
          res.status(400).json({ error: 'One or more selected shirts are unavailable.' });
          return;
        }

        const unitPrice = promoActive
          ? authoritative.promoPrice
          : authoritative.regularPrice;
        const lineTotal = unitPrice * qty;
        grandTotal += lineTotal;
        totalQuantity += qty;

        verifiedItems.push({
          productId,
          name: authoritative.name,
          color,
          size,
          quantity: qty,
          unitPrice,
          lineTotal,
        });
      }

      const orderRef = `YM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const itemsSummary = verifiedItems
        .map(
          (it) =>
            `${it.quantity}x ${it.name} (${it.color}, ${it.size}) = ${SERVER_PROMO_CONFIG.currencySymbol}${it.lineTotal}`
        )
        .join('; ');
      const totalFormatted = `${SERVER_PROMO_CONFIG.currencySymbol}${grandTotal}`;

      const deliveryStatus = await sendViaWhatsAppCloudApi({
        orderRef,
        customerName,
        customerPhone,
        fulfillment,
        location: fulfillment === 'delivery' ? location : 'Pick Up',
        itemsSummary,
        totalFormatted,
        paymentRefNote: paymentRefNote || customerName,
      });

      res.status(200).json({
        orderRef,
        deliveryStatus,
        total: grandTotal,
        totalQuantity,
        currencySymbol: SERVER_PROMO_CONFIG.currencySymbol,
        items: verifiedItems,
        message:
          deliveryStatus === 'sent'
            ? 'Your order has been sent to our WhatsApp line.'
            : 'Order verified! Tap the WhatsApp button below to send it directly to YAHWEH MERCH.',
      });
    } catch {
      res.status(500).json({
        error: 'Unable to submit order right now. Please use the WhatsApp button.',
      });
    }
  });

  // Admin status (never exposes hashes/secrets)
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const store = readStore();
    res.json({
      envConfigured: envPasscodeSet,
      claimed: envPasscodeSet || Boolean(store.adminPasswordHash),
      authenticated: isAdminAuthenticated(req),
    });
  });

  // One-time first-run admin setup when ADMIN_PASSCODE env var is unset and unclaimed
  app.post('/api/admin/setup', loginLimiter, (req: Request, res: Response) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({ error: 'Admin passcode is managed via server secrets.' });
      return;
    }
    const store = readStore();
    if (store.adminPasswordHash) {
      res.status(403).json({ error: 'Admin password has already been configured.' });
      return;
    }
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Choose a password between 8 and 128 characters.',
      });
      return;
    }
    store.adminPasswordHash = hashPassword(password);
    writeStore(store);
    const token = createSessionToken();
    res.status(201).json({ token });
  });

  // Admin sign-in (env override takes precedence over claimed scrypt hash)
  app.post('/api/admin/login', loginLimiter, (req: Request, res: Response) => {
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!safeEqual(password, envPasscode)) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      res.json({ token: createSessionToken() });
      return;
    }

    const store = readStore();
    if (!store.adminPasswordHash || !verifyPassword(password, store.adminPasswordHash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    res.json({ token: createSessionToken() });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // Protected: add a new design to stock
  app.post('/api/admin/products', adminLimiter, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const name = sanitizeText(body?.name, 70);
    const scripture = sanitizeText(body?.scripture, 40);
    const categoryRaw = sanitizeText(body?.category, 20);
    const category = VALID_CATEGORIES.has(categoryRaw)
      ? (categoryRaw as ServerProductRecord['category'])
      : 'Typography';
    const description = sanitizeText(body?.description, 260);
    const regularPrice = Number(body?.regularPrice);
    const promoPrice = Number(body?.promoPrice);
    const imageUrl = sanitizeImageUrl(body?.imageUrl);

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter a design name.' });
      return;
    }
    if (!Number.isFinite(regularPrice) || regularPrice < 1 || regularPrice > 50000) {
      res.status(400).json({ error: 'Please enter a valid regular price.' });
      return;
    }
    if (!Number.isFinite(promoPrice) || promoPrice < 1 || promoPrice > 50000) {
      res.status(400).json({ error: 'Please enter a valid promo price.' });
      return;
    }

    const rawVariants = Array.isArray(body?.variants) ? body.variants : [];
    const variants: ServerProductRecord['variants'] = [];

    for (const v of rawVariants.slice(0, 8)) {
      if (!v || typeof v !== 'object') continue;
      const entry = v as Record<string, unknown>;
      const color = sanitizeText(entry.color, 30);
      if (!color) continue;
      const swatchHex = sanitizeHexColor(entry.swatchHex);
      const variantImg = sanitizeImageUrl(entry.image) || imageUrl;
      variants.push({
        color,
        swatchHex,
        image: variantImg,
        frameBg: swatchHex.toUpperCase() === '#FFFFFF' ? '#141413' : '#FFFFFF',
        sheetLayout: 'single',
        hasBackMockup: false,
      });
    }

    if (variants.length === 0) {
      res.status(400).json({ error: 'Add at least one T-shirt color.' });
      return;
    }

    const newProduct: ServerProductRecord = {
      id: slugifyId(name),
      name,
      scripture: scripture || undefined,
      regularPrice: Math.round(regularPrice),
      promoPrice: Math.round(promoPrice),
      category,
      fit: 'Relaxed unisex fit',
      description:
        description || 'New YAHWEH MERCH release available in sizes M to 4XL.',
      sizes: getDefaultSizes(),
      variants,
      featured: false,
      defaultSide: 'front',
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    const store = readStore();
    store.customProducts.unshift(newProduct);
    writeStore(store);

    res.status(201).json({ product: newProduct });
  });

  // Protected: delete custom-added stock design
  app.delete('/api/admin/products/:id', adminLimiter, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const store = readStore();
    const before = store.customProducts.length;
    store.customProducts = store.customProducts.filter((p) => p.id !== id);
    if (store.customProducts.length === before) {
      res.status(404).json({ error: 'Design not found.' });
      return;
    }
    writeStore(store);
    res.json({ deleted: id });
  });

  // Generic error handler — never leak stack traces or internal secrets
  app.use((err: Error, _req: Request, res: Response, _next: express.NextFunction) => {
    if (err && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  // Cache immutable optimized WebP/MP4 media aggressively for repeat mobile visits
  app.use('/assets/optimized', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    next();
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        dotfiles: 'ignore',
        index: 'index.html',
        maxAge: '1h',
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YAHWEH MERCH server listening on port ${PORT}`);
  });
}

createApp();
