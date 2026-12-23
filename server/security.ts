import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.CAPTCHA_SECRET?.trim() || EPHEMERAL_SECRET;
}

/**
 * Constant-time string comparison to avoid timing leaks on tokens & signatures.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Password hashing using Node scrypt with per-password random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

/**
 * Sanitize free-form plain text: strip control chars, angle brackets, and clamp length.
 */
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

const MAX_DATA_URL_BYTES = 450 * 1024;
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

/**
 * Validate image URLs and uploaded raster images.
 * Rejects javascript:, SVG/HTML data URLs, spoofed MIME types, and loopback SSRF paths.
 */
export function sanitizeImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('data:')) {
    const match = DATA_URL_RE.exec(trimmed);
    if (!match) return '';
    const [, mime, b64] = match;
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

  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/')
  ) {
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

/**
 * Sliding-window in-memory IP rate limiter.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message?: string;
}) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.socket.remoteAddress) || 'unknown';

    const recent = (hits.get(ip) || []).filter((ts) => now - ts < options.windowMs);
    if (recent.length >= options.max) {
      res.setHeader('Retry-After', String(Math.ceil(options.windowMs / 1000)));
      res.status(429).json({
        error: options.message || 'Too many requests. Please try again later.',
      });
      return;
    }

    recent.push(now);
    hits.set(ip, recent);

    // Opportunistic cleanup so memory stays bounded
    if (hits.size > 2000) {
      for (const [k, list] of hits.entries()) {
        const alive = list.filter((ts) => now - ts < options.windowMs);
        if (alive.length === 0) hits.delete(k);
        else hits.set(k, alive);
      }
    }

    next();
  };
}

/**
 * Signed, single-use math CAPTCHA challenge (zero external scripts required).
 */
const consumedNonces = new Map<string, number>();

export function issueCaptchaChallenge(): {
  question: string;
  token: string;
} {
  const a = crypto.randomInt(2, 12);
  const b = crypto.randomInt(1, 10);
  const answer = String(a + b);
  const nonce = crypto.randomBytes(12).toString('hex');
  const exp = Date.now() + 5 * 60 * 1000;
  const payload = `${nonce}.${exp}.${answer}`;
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');
  return {
    question: `What is ${a} + ${b}?`,
    token: `${nonce}.${exp}.${sig}`,
  };
}

export function verifyCaptchaChallenge(token: unknown, answer: unknown): boolean {
  if (typeof token !== 'string' || typeof answer !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!nonce || !Number.isFinite(exp) || Date.now() > exp) return false;
  if (consumedNonces.has(nonce)) return false;

  const cleanAnswer = answer.replace(/[^\d]/g, '');
  if (!cleanAnswer) return false;

  const payload = `${nonce}.${expStr}.${cleanAnswer}`;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');

  if (!safeEqual(sig, expectedSig)) return false;

  // Consume nonce to prevent replay
  consumedNonces.set(nonce, exp);
  if (consumedNonces.size > 1000) {
    const now = Date.now();
    for (const [n, e] of consumedNonces.entries()) {
      if (now > e) consumedNonces.delete(n);
    }
  }
  return true;
}

/**
 * Verify Meta X-Hub-Signature-256 against the raw request body Buffer.
 */
export function verifyMetaWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  appSecret: string | undefined
): boolean {
  if (!rawBody || !signatureHeader || !appSecret) return false;
  if (!signatureHeader.startsWith('sha256=')) return false;
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  return safeEqual(signatureHeader, expected);
}
