import crypto from 'node:crypto';
import {
  parseJsonBody,
  sanitizePhone,
  sanitizeText,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/auth.js';
import {
  BASE_CATALOG_MAP,
  PROMO_CONFIG,
  isPromoActiveNow,
  readCustomProducts,
} from './_lib/store.js';
import { recordOrderAnalytics } from './_lib/analytics.js';

const VALID_SIZES = new Set(['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL']);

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
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
  const recipient = formatWaNumber(process.env.WHATSAPP_RECIPIENT_NUMBER?.trim());
  const templateName =
    process.env.WHATSAPP_TEMPLATE_NAME?.trim() || 'yahweh_order_notification';
  const templateLang =
    process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() ||
    process.env.WHATSAPP_TEMPLATE_LANG?.trim() ||
    'en_US';

  if (
    !accessToken ||
    accessToken === 'free_wa_me_mode' ||
    !phoneNumberId ||
    /^0+$/.test(phoneNumberId) ||
    !recipient
  ) {
    return 'fallback';
  }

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
    return 'fallback';
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    let payload: Record<string, unknown>;
    try {
      payload = await parseJsonBody(req, 24 * 1024);
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Request payload is too large.' });
        return;
      }
      sendJson(res, 400, { error: 'Invalid order request.' });
      return;
    }

    // Honeypot bot check (hidden field must stay empty)
    if (
      typeof payload.companyWebsite === 'string' &&
      payload.companyWebsite.trim().length > 0
    ) {
      sendJson(res, 400, { error: 'Unable to process order.' });
      return;
    }

    if (payload.consentAccepted !== true) {
      sendJson(res, 400, {
        error: 'Please accept the privacy notice before placing your order.',
      });
      return;
    }

    const customerName = sanitizeText(payload.customerName, 80);
    const customerPhone = sanitizePhone(payload.customerPhone);
    const fulfillment =
      payload.fulfillment === 'pickup'
        ? 'pickup'
        : payload.fulfillment === 'delivery'
          ? 'delivery'
          : null;
    const location = sanitizeText(payload.location, 180);
    const paymentRefNote = sanitizeText(payload.paymentRefNote, 120);

    if (customerName.length < 2) {
      sendJson(res, 400, { error: 'Please enter your full name.' });
      return;
    }
    if (!customerPhone) {
      sendJson(res, 400, { error: 'Please enter a valid phone number.' });
      return;
    }
    if (!fulfillment) {
      sendJson(res, 400, { error: 'Please choose delivery or pick up.' });
      return;
    }
    if (fulfillment === 'delivery' && location.length < 3) {
      sendJson(res, 400, { error: 'Please provide your delivery location.' });
      return;
    }

    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    if (rawItems.length === 0 || rawItems.length > 40) {
      sendJson(res, 400, {
        error: 'Your cart must contain between 1 and 40 line items.',
      });
      return;
    }

    const customProducts = await readCustomProducts();
    const promoActive = isPromoActiveNow();
    const customMap = new Map(customProducts.map((p) => [p.id, p]));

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
        sendJson(res, 400, { error: 'Invalid cart item.' });
        return;
      }
      const item = entry as Record<string, unknown>;
      const productId = sanitizeText(item.productId, 80);
      const color = sanitizeText(item.color, 40) || 'Black';
      const size = sanitizeText(item.size, 8);
      const qty = Number(item.quantity);

      if (!VALID_SIZES.has(size)) {
        sendJson(res, 400, { error: 'Invalid shirt size selected.' });
        return;
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 500) {
        sendJson(res, 400, { error: 'Item quantity must be between 1 and 500.' });
        return;
      }

      const base = BASE_CATALOG_MAP[productId];
      const custom = customMap.get(productId);
      const authoritative = base || custom;
      if (!authoritative) {
        sendJson(res, 400, { error: 'One or more selected shirts are unavailable.' });
        return;
      }

      const matchedVariant = custom?.variants.find(
        (v) => v.color.toLowerCase() === color.toLowerCase()
      );
      if (matchedVariant?.outOfStock === true) {
        sendJson(res, 400, {
          error: `Sorry, ${authoritative.name} - ${color} is currently out of stock.`,
        });
        return;
      }
      if (matchedVariant?.stock && size in matchedVariant.stock) {
        const available = matchedVariant.stock[size as keyof typeof matchedVariant.stock];
        if (typeof available === 'number' && available <= 0) {
          sendJson(res, 400, {
            error: `Sorry, ${authoritative.name} - ${color} - ${size} is currently sold out.`,
          });
          return;
        }
      }

      const unitPrice = promoActive
        ? matchedVariant?.promoPrice ?? authoritative.promoPrice
        : matchedVariant?.regularPrice ?? authoritative.regularPrice;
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
          `${it.name} - ${it.color} - ${it.size} x${it.quantity} - ${PROMO_CONFIG.currencySymbol}${it.lineTotal}`
      )
      .join('; ');
    const totalFormatted = `${PROMO_CONFIG.currencySymbol}${grandTotal}`;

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

    try {
      await recordOrderAnalytics({
        orderRef,
        createdAt: new Date().toISOString(),
        customerName,
        customerPhone,
        fulfillment,
        itemsSummary,
        total: grandTotal,
        totalQuantity,
        deliveryStatus,
      });
    } catch (analyticsErr) {
      console.error(
        '[api/orders] Could not log order analytics:',
        analyticsErr instanceof Error ? analyticsErr.message : 'unknown error'
      );
    }

    sendJson(res, 200, {
      orderRef,
      deliveryStatus,
      total: grandTotal,
      totalQuantity,
      currencySymbol: PROMO_CONFIG.currencySymbol,
      items: verifiedItems,
      message:
        deliveryStatus === 'sent'
          ? 'Your order has been sent to our WhatsApp line.'
          : 'Order verified! Tap the WhatsApp button below to send it directly to YAHWEH MERCH.',
    });
  } catch {
    sendJson(res, 500, {
      error: 'Unable to submit order right now. Please use the WhatsApp button.',
    });
  }
}
