import {
  parseJsonBody,
  sanitizeText,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/auth.js';
import { recordAnalyticsEvent, type AnalyticsEventType } from '../_lib/analytics.js';

const VALID_TYPES = new Set<AnalyticsEventType>(['visit', 'product_view', 'whatsapp_tap']);

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await parseJsonBody(req, 4 * 1024);
    } catch {
      sendJson(res, 400, { error: 'Invalid event payload.' });
      return;
    }

    const rawType = typeof body.type === 'string' ? body.type.trim() : '';
    if (!VALID_TYPES.has(rawType as AnalyticsEventType)) {
      sendJson(res, 400, { error: 'Unsupported event type.' });
      return;
    }

    await recordAnalyticsEvent({
      type: rawType as AnalyticsEventType,
      visitorId: typeof body.visitorId === 'string' ? sanitizeText(body.visitorId, 80) : undefined,
      productId: typeof body.productId === 'string' ? sanitizeText(body.productId, 80) : undefined,
      productName:
        typeof body.productName === 'string' ? sanitizeText(body.productName, 70) : undefined,
    });

    sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error(
      '[api/analytics/event] Error:',
      err instanceof Error ? err.message : 'unknown error'
    );
    // Keep public tracking non-disruptive
    sendJson(res, 200, { ok: false });
  }
}
