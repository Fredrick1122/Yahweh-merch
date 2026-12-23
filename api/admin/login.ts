import {
  createSessionToken,
  getAdminPassword,
  parseJsonBody,
  safeEqual,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/auth.js';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: ApiRequest): string {
  const fwd = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return;
  }
  entry.count += 1;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method === 'OPTIONS') {
      res.setHeader('Allow', 'POST, OPTIONS');
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const adminPassword = getAdminPassword();
    if (!adminPassword) {
      sendJson(res, 500, { error: 'ADMIN_PASSWORD is not set on server' });
      return;
    }

    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      sendJson(res, 429, {
        error: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await parseJsonBody(req, 8 * 1024);
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Request payload is too large.' });
        return;
      }
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }

    const password = typeof body.password === 'string' ? body.password : '';
    if (!password || password.length > 128 || !safeEqual(password, adminPassword)) {
      recordFailedAttempt(ip);
      sendJson(res, 401, { error: 'Incorrect password' });
      return;
    }

    failedAttempts.delete(ip);
    const token = createSessionToken();
    if (!token) {
      sendJson(res, 500, { error: 'Unable to create session token.' });
      return;
    }

    sendJson(res, 200, { success: true, token });
  } catch {
    sendJson(res, 500, { error: 'Server error during sign-in.' });
  }
}
