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
  issueCaptchaChallenge,
  safeEqual,
  sanitizeHexColor,
  sanitizeImageUrl,
  sanitizePhone,
  sanitizeText,
  slugifyId,
  verifyMetaWebhookSignature,
} from './server/security.ts';
import {
  createSessionToken as createStatelessToken,
  getAdminPassword,
  verifySessionToken,
  type ApiRequest,
  type ApiResponse,
} from './api/_lib/auth.ts';
import catalogHandler from './api/catalog.ts';
import ordersHandler from './api/orders.ts';
import adminProductsHandler from './api/admin/products.ts';
import adminProductByIdHandler from './api/admin/products/[id].ts';
import analyticsEventHandler from './api/analytics/event.ts';
import adminAnalyticsHandler from './api/admin/analytics.ts';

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

function createSessionToken(): string | null {
  return createStatelessToken();
}

function isAdminAuthenticated(req: Request): boolean {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  return verifySessionToken(header.slice(7).trim());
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
const analyticsLimiter = createRateLimiter({ windowMs: 60_000, max: 45 });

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
        IS_PROD
          ? "connect-src 'self' https://graph.facebook.com"
          : "connect-src 'self' ws: wss: https://graph.facebook.com",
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
          'GET, POST, PATCH, PUT, DELETE, OPTIONS'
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
  app.use('/api/admin/products', express.json({ limit: '3mb' }));
  app.use('/api/admin', express.json({ limit: '16kb' }));
  app.use('/api', express.json({ limit: '8kb' }));

  // Health check (no version/env leakage)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Public custom catalog designs added via Stock Studio (shared handler with Vercel)
  app.get('/api/catalog', (req: Request, res: Response) => {
    void catalogHandler(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  // Signed math CAPTCHA endpoint
  app.get('/api/captcha', captchaLimiter, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(issueCaptchaChallenge());
  });

  // Secure order submission endpoint (shared handler with Vercel)
  app.post('/api/orders', orderLimiter, (req: Request, res: Response) => {
    void ordersHandler(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  // Public lightweight browse/tap analytics endpoint (shared handler with Vercel)
  app.post('/api/analytics/event', analyticsLimiter, (req: Request, res: Response) => {
    Promise.resolve(
      analyticsEventHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
    ).catch((err) => {
      console.error(
        '[server] /api/analytics/event error:',
        err instanceof Error ? err.message : err
      );
      if (!res.headersSent && !res.writableEnded) {
        res.status(200).json({ ok: false });
      }
    });
  });

  // Admin status (matches Vercel /api/admin/status contract — never exposes secrets)
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const envConfigured = Boolean(getAdminPassword());
    res.json({
      envConfigured,
      claimed: envConfigured,
      authenticated: envConfigured && isAdminAuthenticated(req),
    });
  });

  // Admin sign-in (matches Vercel /api/admin/login contract strictly using process.env.ADMIN_PASSWORD)
  app.post('/api/admin/login', loginLimiter, (req: Request, res: Response) => {
    try {
      const adminPassword = getAdminPassword();
      if (!adminPassword) {
        res.status(500).json({ error: 'ADMIN_PASSWORD is not set on server' });
        return;
      }

      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password || password.length > 128 || !safeEqual(password, adminPassword)) {
        res.status(401).json({ error: 'Incorrect password' });
        return;
      }

      const token = createSessionToken();
      if (!token) {
        res.status(500).json({ error: 'Unable to create session token.' });
        return;
      }
      res.status(200).json({ success: true, token });
    } catch {
      res.status(500).json({ error: 'Server error during sign-in.' });
    }
  });

  app.post('/api/admin/logout', (_req: Request, res: Response) => {
    res.json({ success: true });
  });

  // Protected: live visitor & order report dashboard (shared handler with Vercel)
  app.all('/api/admin/analytics', adminLimiter, (req: Request, res: Response) => {
    Promise.resolve(
      adminAnalyticsHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
    ).catch((err) => {
      console.error(
        '[server] /api/admin/analytics error:',
        err instanceof Error ? err.message : err
      );
      if (!res.headersSent && !res.writableEnded) {
        res.status(500).json({ error: 'Unable to load live report right now.' });
      }
    });
  });

  // Protected: list/create grouped designs & add color variants (shared handler with Vercel)
  app.all('/api/admin/products', adminLimiter, (req: Request, res: Response) => {
    Promise.resolve(
      adminProductsHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
    ).catch((err) => {
      console.error('[server] /api/admin/products error:', err instanceof Error ? err.message : err);
      if (!res.headersSent && !res.writableEnded) {
        res.status(500).json({ error: 'Unable to save design right now.' });
      }
    });
  });

  // Protected: edit/replace image/delete single color variant or design group (shared handler with Vercel)
  app.all('/api/admin/products/:id', adminLimiter, (req: Request, res: Response) => {
    const mergedQuery: Record<string, string | string[] | undefined> = {
      id: req.params.id,
    };
    if (typeof req.query.color === 'string') {
      mergedQuery.color = req.query.color;
    } else if (Array.isArray(req.query.color) && typeof req.query.color[0] === 'string') {
      mergedQuery.color = req.query.color[0];
    }
    const apiReq = Object.create(req) as ApiRequest;
    Object.defineProperty(apiReq, 'query', {
      value: mergedQuery,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    Promise.resolve(
      adminProductByIdHandler(apiReq, res as unknown as ApiResponse)
    ).catch((err) => {
      console.error(
        '[server] /api/admin/products/:id error:',
        err instanceof Error ? err.message : err
      );
      if (!res.headersSent && !res.writableEnded) {
        res.status(500).json({ error: 'Unable to update design right now.' });
      }
    });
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
    // HMR and WebSockets are disabled in this preview environment; serve a
    // WebSocket-free /@vite/client shim so Vite's injected script never throws
    // "WebSocket closed without opened." while CSS injection keeps working.
    const viteClientShim = [
      'const styleSheets = new Map();',
      'export class ErrorOverlay extends HTMLElement {}',
      'export function createHotContext() {',
      '  return {',
      '    data: {},',
      '    accept() {},',
      '    acceptExports() {},',
      '    dispose() {},',
      '    prune() {},',
      '    decline() {},',
      '    invalidate() {},',
      '    on() {},',
      '    off() {},',
      '    send() {},',
      '  };',
      '}',
      'export function injectQuery(url) {',
      '  return url;',
      '}',
      'export function updateStyle(id, content) {',
      '  let style = styleSheets.get(id);',
      '  if (!style) {',
      '    style = document.createElement("style");',
      '    style.setAttribute("data-vite-dev-id", id);',
      '    document.head.appendChild(style);',
      '    styleSheets.set(id, style);',
      '  }',
      '  style.textContent = content;',
      '}',
      'export function removeStyle(id) {',
      '  const style = styleSheets.get(id);',
      '  if (style) {',
      '    style.remove();',
      '    styleSheets.delete(id);',
      '  }',
      '}',
      '',
    ].join('\n');

    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(viteClientShim);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YAHWEH MERCH server listening on port ${PORT}`);
  });
}

createApp();
