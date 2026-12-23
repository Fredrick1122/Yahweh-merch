import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  method?: string;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (body: unknown) => ApiResponse;
  send?: (body: unknown) => ApiResponse;
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function setApiHeaders(res: ApiResponse): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

export function sendJson(res: ApiResponse, statusCode: number, data: unknown): void {
  if (res.writableEnded || res.headersSent) return;
  setApiHeaders(res);
  res.statusCode = statusCode;
  res.end(JSON.stringify(data));
}

export async function parseJsonBody(
  req: ApiRequest,
  maxBytes = 24 * 1024
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    const parsed = JSON.parse(req.body || '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  }
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    const parsed = JSON.parse(req.body.toString('utf8') || '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  }

  return await new Promise<Record<string, unknown>>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
      total += buf.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', () => reject(new Error('READ_ERROR')));
  });
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Reads admin password strictly from server-side process.env.ADMIN_PASSWORD.
 * Never exposed to client code or returned in responses.
 */
export function getAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD ?? '').trim();
}

function getSessionSecret(): string | null {
  const explicit = (process.env.ADMIN_SESSION_SECRET ?? '').trim();
  if (explicit) return explicit;
  const adminPassword = getAdminPassword();
  if (!adminPassword) return null;
  // Derive deterministic signing key per ADMIN_PASSWORD so stateless Bearer tokens
  // remain valid across Vercel serverless function instances and cold starts.
  return crypto
    .createHash('sha256')
    .update(`yahweh-merch-admin-session:${adminPassword}`)
    .digest('hex');
}

export function createSessionToken(): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payloadObj = {
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function extractBearerToken(req: ApiRequest): string {
  const raw = req.headers?.authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

export function verifySessionToken(token: string): boolean {
  if (!token) return false;
  const secret = getSessionSecret();
  if (!secret) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  if (!safeEqual(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      Date.now() <= parsed.exp
    );
  } catch {
    return false;
  }
}

export function isAdminAuthenticated(req: ApiRequest): boolean {
  return verifySessionToken(extractBearerToken(req));
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  const cleaned = value.replace(/[^\d+]/g, '').slice(0, 20);
  const digits = cleaned.replace(/[^\d]/g, '');
  if (digits.length < 9 || digits.length > 15) return '';
  return cleaned.startsWith('+') ? cleaned : `+${digits}`;
}

const MAX_DATA_URL_BYTES = 350 * 1024;
const DATA_URL_RE = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/;

function hasValidImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === 'jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function getImageDebugMeta(image: string): { type: string; sizeKb: number } {
  if (!image) return { type: 'none', sizeKb: 0 };
  if (image.startsWith('data:image/')) {
    const match = DATA_URL_RE.exec(image);
    const mime = match ? `image/${match[1]}` : 'data URL';
    const idx = image.indexOf(',');
    const b64Len = idx >= 0 ? image.length - idx - 1 : 0;
    const bytes = Math.floor((b64Len * 3) / 4);
    return { type: `data URL (${mime})`, sizeKb: Math.max(1, Math.round(bytes / 1024)) };
  }
  if (image.startsWith('blob:')) return { type: 'blob URL (invalid)', sizeKb: 0 };
  if (image.startsWith('/assets/')) return { type: 'built-in asset', sizeKb: 0 };
  return { type: 'external URL', sizeKb: 0 };
}

export function sanitizeImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  // Never allow temporary tab-local blob: URLs
  if (trimmed.toLowerCase().startsWith('blob:')) return '';

  // Allow strictly validated raster base64 uploads (never SVG/HTML)
  if (trimmed.startsWith('data:')) {
    const match = DATA_URL_RE.exec(trimmed);
    if (!match) return '';
    const [, mime, b64] = match;
    // Fast pre-check before decoding
    if (b64.length > Math.ceil((MAX_DATA_URL_BYTES * 4) / 3) + 16) return '';
    try {
      const buf = Buffer.from(b64, 'base64');
      if (buf.length === 0 || buf.length > MAX_DATA_URL_BYTES) return '';
      if (!hasValidImageMagicBytes(buf, mime)) return '';
      return `data:image/${mime};base64,${b64}`;
    } catch {
      return '';
    }
  }

  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    if (trimmed.includes('..')) return '';
    return trimmed.slice(0, 300);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return '';
    }
    return parsed.toString().slice(0, 400);
  } catch {
    return '';
  }
}

export function sanitizeHexColor(value: unknown): string {
  if (typeof value !== 'string') return '#141413';
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : '#141413';
}

export function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'design'}-${suffix}`;
}
