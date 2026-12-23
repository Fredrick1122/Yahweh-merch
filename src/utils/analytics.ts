const VISITOR_ID_KEY = 'yahweh_merch_vid';
const SESSION_VISIT_KEY = 'yahweh_merch_visit_sent';

function getAnonymousVisitorId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (!existing || existing.length < 8) {
      existing =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(VISITOR_ID_KEY, existing);
    }
    return existing;
  } catch {
    return '';
  }
}

function sendEvent(payload: {
  type: 'visit' | 'product_view' | 'whatsapp_tap';
  visitorId?: string;
  productId?: string;
  productName?: string;
}): void {
  if (typeof window === 'undefined') return;
  const body = JSON.stringify(payload);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/analytics/event', blob);
      if (sent) return;
    }
  } catch {
    // Fall back to fetch keepalive
  }
  try {
    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking analytics failure ignored
  }
}

/** Records one browse visit per browser tab session (refreshes won't inflate counts). */
export function trackStoreVisit(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.sessionStorage.getItem(SESSION_VISIT_KEY) === '1') return;
    window.sessionStorage.setItem(SESSION_VISIT_KEY, '1');
  } catch {
    // Continue even if sessionStorage is restricted
  }
  sendEvent({
    type: 'visit',
    visitorId: getAnonymousVisitorId(),
  });
}

export function trackProductView(product: { id: string; name: string }): void {
  sendEvent({
    type: 'product_view',
    productId: product.id,
    productName: product.name,
  });
}

export function trackWhatsAppTap(product?: { id: string; name: string }): void {
  sendEvent({
    type: 'whatsapp_tap',
    productId: product?.id,
    productName: product?.name,
  });
}
