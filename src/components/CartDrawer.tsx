import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRAND_CONFIG,
  formatPrice,
  getDisplayPrice,
  type Product,
  type ShirtSize,
} from '../data/catalog';

export interface CartItem {
  key: string;
  product: Product;
  color: string;
  size: ShirtSize;
  quantity: number;
}

interface OrderResult {
  orderRef: string;
  deliveryStatus: 'sent' | 'fallback';
  total: number;
  totalQuantity: number;
  currencySymbol: string;
  message: string;
}

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (key: string, quantity: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
}

function buildCartFallbackUrl(
  items: CartItem[],
  opts: {
    orderRef?: string;
    customerName: string;
    customerPhone: string;
    fulfillment: 'delivery' | 'pickup';
    location: string;
    paymentRefNote: string;
    total: number;
  },
  line: 'primary' | 'secondary'
): string {
  const number =
    line === 'secondary'
      ? BRAND_CONFIG.whatsappSecondary
      : BRAND_CONFIG.whatsappPrimary;
  const lines = items.map(
    (it) =>
      `• ${it.quantity}x ${it.product.name} (${it.color}, ${it.size}) — ${formatPrice(
        getDisplayPrice(it.product) * it.quantity
      )}`
  );
  const text = [
    `Hi ${BRAND_CONFIG.name}, I would like to place an order${
      opts.orderRef ? ` (${opts.orderRef})` : ''
    }:`,
    '',
    ...lines,
    '',
    `Total: ${formatPrice(opts.total)}`,
    `Name / MoMo Ref: ${opts.customerName || 'Pending'}`,
    `Phone: ${opts.customerPhone || 'Pending'}`,
    `Fulfillment: ${
      opts.fulfillment === 'delivery'
        ? `Delivery — ${opts.location}`
        : 'Pick Up'
    }`,
    opts.paymentRefNote ? `Payment Note: ${opts.paymentRefNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [fulfillment, setFulfillment] = useState<'delivery' | 'pickup'>('delivery');
  const [location, setLocation] = useState('');
  const [paymentRefNote, setPaymentRefNote] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [companyWebsite, setCompanyWebsite] = useState(''); // Honeypot

  const [captchaQuestion, setCaptchaQuestion] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');

  const [copiedMomo, setCopiedMomo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null);

  const loadCaptcha = async () => {
    try {
      const res = await fetch('/api/captcha', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { question?: string; token?: string };
      if (data.question && data.token) {
        setCaptchaQuestion(data.question);
        setCaptchaToken(data.token);
        setCaptchaAnswer('');
      }
    } catch {
      setCaptchaQuestion('Unable to load verification.');
    }
  };

  useEffect(() => {
    if (!open) return;
    setOrderResult(null);
    setErrorMsg('');
    loadCaptcha();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + getDisplayPrice(item.product) * item.quantity,
    0
  );
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const copyMomoNumber = async () => {
    try {
      await navigator.clipboard.writeText(BRAND_CONFIG.payment.accountNumber);
      setCopiedMomo(true);
      window.setTimeout(() => setCopiedMomo(false), 1800);
    } catch {
      // Clipboard fallback ignored quietly
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg('');

    if (items.length === 0) {
      setErrorMsg('Add at least one shirt to your bag first.');
      return;
    }
    if (!consentAccepted) {
      setErrorMsg('Please accept the privacy notice to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          fulfillment,
          location,
          paymentRefNote,
          consentAccepted,
          companyWebsite,
          captchaToken,
          captchaAnswer,
          items: items.map((it) => ({
            productId: it.product.id,
            color: it.color,
            size: it.size,
            quantity: it.quantity,
          })),
        }),
      });

      const data = (await res.json()) as OrderResult & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit order. Please try again.');
        loadCaptcha();
        return;
      }

      setOrderResult(data);
    } catch {
      // Network failure -> still show clean fallback wa.me order link
      setOrderResult({
        orderRef: 'DIRECT',
        deliveryStatus: 'fallback',
        total: subtotal,
        totalQuantity: totalCount,
        currencySymbol: BRAND_CONFIG.currencySymbol,
        message: 'Could not reach the server. Send your order directly on WhatsApp below.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      className="fixed inset-0 z-[60] flex justify-end bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in flex h-full w-full max-w-lg flex-col bg-brand-bg text-brand-primary shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between hairline-b px-6 py-5">
          <div>
            <h2
              id="cart-drawer-title"
              className="font-display text-2xl font-normal text-brand-primary"
            >
              Order Bag
            </h2>
            <p className="mt-0.5 tabular-nums text-[12px] text-brand-secondary">
              {totalCount} {totalCount === 1 ? 'item' : 'items'} · Bulk orders supported
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order bag"
            className="inline-flex h-10 w-10 items-center justify-center text-brand-primary transition-opacity hover:opacity-65"
          >
            <X className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-2xl font-normal text-brand-primary">
                Your bag is empty.
              </p>
              <p className="mt-2 text-[13px] text-brand-secondary">
                Select any shirt, pick your color and size (M – 4XL), and add it here for single or bulk orders.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 inline-flex h-11 items-center justify-center bg-brand-btn px-6 text-[12px] font-medium tracking-[0.06em] text-brand-btn-text"
              >
                Browse Collection
              </button>
            </div>
          ) : orderResult ? (
            <div className="flex flex-col gap-5 py-4">
              <div className="hairline-all bg-brand-surface p-5">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-secondary">
                  <ShieldCheck className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  <span>Order Reference: {orderResult.orderRef}</span>
                </p>
                <h3 className="mt-2 font-display text-2xl font-normal text-brand-primary">
                  {orderResult.deliveryStatus === 'sent'
                    ? 'Order sent to WhatsApp'
                    : 'Ready to send via WhatsApp'}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-brand-secondary">
                  {orderResult.message}
                </p>
                <p className="mt-3 tabular-nums text-[15px] font-medium text-brand-primary">
                  Verified Total: {orderResult.currencySymbol}
                  {orderResult.total} ({orderResult.totalQuantity}{' '}
                  {orderResult.totalQuantity === 1 ? 'shirt' : 'shirts'})
                </p>
              </div>

              {/* Mobile Money transfer reminder */}
              <div className="hairline-all bg-brand-surface p-5 text-[13px]">
                <p className="font-medium text-brand-primary">
                  Mobile Money Payment Details
                </p>
                <p className="mt-1 tabular-nums text-brand-primary">
                  {BRAND_CONFIG.payment.accountNumber} · {BRAND_CONFIG.payment.accountName}
                </p>
                <p className="mt-1 text-[12px] text-brand-secondary">
                  Reference your name: <strong className="text-brand-primary">{customerName}</strong>
                </p>
              </div>

              {/* Fallback wa.me buttons always shown on fallback and as convenience */}
              <div className="flex flex-col gap-2.5">
                <a
                  href={buildCartFallbackUrl(
                    items,
                    {
                      orderRef: orderResult.orderRef,
                      customerName,
                      customerPhone,
                      fulfillment,
                      location,
                      paymentRefNote,
                      total: orderResult.total,
                    },
                    'primary'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 bg-brand-btn px-5 text-[13px] font-medium tracking-[0.05em] text-brand-btn-text transition-opacity hover:opacity-85"
                >
                  <span>
                    {orderResult.deliveryStatus === 'sent'
                      ? 'Open WhatsApp Conversation'
                      : 'Send Order on WhatsApp'}
                  </span>
                  <ArrowUpRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                </a>

                <a
                  href={buildCartFallbackUrl(
                    items,
                    {
                      orderRef: orderResult.orderRef,
                      customerName,
                      customerPhone,
                      fulfillment,
                      location,
                      paymentRefNote,
                      total: orderResult.total,
                    },
                    'secondary'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 hairline-all bg-brand-surface px-4 text-[12px] font-medium text-brand-primary"
                >
                  <span>WhatsApp Line 2 ({BRAND_CONFIG.phoneDisplaySecondary})</span>
                  <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onClearCart();
                    setOrderResult(null);
                    onClose();
                  }}
                  className="mt-2 h-10 text-[12px] font-medium text-brand-secondary underline underline-offset-4 hover:text-brand-primary"
                >
                  Clear bag & continue browsing
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
              {/* Line items */}
              <ul className="flex flex-col gap-4 hairline-b pb-5">
                {items.map((item) => {
                  const unit = getDisplayPrice(item.product);
                  return (
                    <li
                      key={item.key}
                      className="flex items-start justify-between gap-4 hairline-all bg-brand-surface p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-[17px] font-normal text-brand-primary">
                          {item.product.name}
                        </p>
                        <p className="mt-0.5 text-[12px] text-brand-secondary">
                          {item.color} · Size {item.size} ·{' '}
                          <span className="tabular-nums">{formatPrice(unit)}</span> each
                        </p>
                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                            aria-label={`Decrease quantity for ${item.product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center hairline-all text-brand-primary hover:border-brand-primary"
                          >
                            <Minus className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={item.quantity}
                            onChange={(e) => {
                              const parsed = parseInt(e.target.value, 10);
                              if (Number.isFinite(parsed)) {
                                onUpdateQty(item.key, Math.min(500, Math.max(1, parsed)));
                              }
                            }}
                            aria-label={`Quantity for ${item.product.name}`}
                            className="h-8 w-14 hairline-all bg-brand-bg text-center tabular-nums text-[12px] text-brand-primary"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(item.key, Math.min(500, item.quantity + 1))
                            }
                            aria-label={`Increase quantity for ${item.product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center hairline-all text-brand-primary hover:border-brand-primary"
                          >
                            <Plus className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-3 shrink-0">
                        <span className="tabular-nums text-[14px] font-medium text-brand-primary">
                          {formatPrice(unit * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label={`Remove ${item.product.name} from bag`}
                          className="text-brand-secondary transition-colors hover:text-brand-primary"
                        >
                          <Trash2 className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}

                <li className="flex items-baseline justify-between pt-2">
                  <span className="text-[13px] text-brand-secondary">
                    Estimated Subtotal
                  </span>
                  <span className="tabular-nums text-xl font-medium text-brand-primary">
                    {formatPrice(subtotal)}
                  </span>
                </li>
              </ul>

              {/* Mobile Money Payment Details */}
              <div className="hairline-all bg-brand-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-brand-secondary">
                      {BRAND_CONFIG.payment.method}
                    </p>
                    <p className="mt-1 tabular-nums text-[17px] font-medium text-brand-primary">
                      {BRAND_CONFIG.payment.accountNumber}
                    </p>
                    <p className="text-[12px] font-medium tracking-[0.04em] text-brand-primary">
                      {BRAND_CONFIG.payment.accountName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyMomoNumber}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 hairline-all px-3 text-[11px] font-medium text-brand-primary hover:border-brand-primary"
                  >
                    {copiedMomo ? (
                      <>
                        <Check className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-2.5 text-[12px] leading-relaxed text-brand-secondary">
                  {BRAND_CONFIG.payment.instruction}
                </p>
              </div>

              {/* Honeypot field — hidden from humans */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="companyWebsite">Website</label>
                <input
                  id="companyWebsite"
                  name="companyWebsite"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={companyWebsite}
                  onChange={(e) => setCompanyWebsite(e.target.value)}
                />
              </div>

              {/* Customer Details */}
              <div className="flex flex-col gap-3.5">
                <div>
                  <label
                    htmlFor="order-name"
                    className="mb-1.5 block text-[12px] font-medium text-brand-primary"
                  >
                    Full Name (used as MoMo reference)
                  </label>
                  <input
                    id="order-name"
                    type="text"
                    required
                    maxLength={80}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Kwame Mensah"
                    className="h-11 w-full hairline-all bg-brand-surface px-3.5 text-[14px] text-brand-primary placeholder:text-brand-secondary/60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="order-phone"
                    className="mb-1.5 block text-[12px] font-medium text-brand-primary"
                  >
                    Phone / WhatsApp Number
                  </label>
                  <input
                    id="order-phone"
                    type="tel"
                    required
                    maxLength={20}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. +233 50 123 4567"
                    className="h-11 w-full hairline-all bg-brand-surface px-3.5 tabular-nums text-[14px] text-brand-primary placeholder:text-brand-secondary/60"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-[12px] font-medium text-brand-primary">
                    Fulfillment
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFulfillment('delivery')}
                      aria-pressed={fulfillment === 'delivery'}
                      className={`h-10 text-[12px] font-medium transition-colors ${
                        fulfillment === 'delivery'
                          ? 'bg-brand-btn text-brand-btn-text'
                          : 'hairline-all bg-brand-surface text-brand-primary'
                      }`}
                    >
                      Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setFulfillment('pickup')}
                      aria-pressed={fulfillment === 'pickup'}
                      className={`h-10 text-[12px] font-medium transition-colors ${
                        fulfillment === 'pickup'
                          ? 'bg-brand-btn text-brand-btn-text'
                          : 'hairline-all bg-brand-surface text-brand-primary'
                      }`}
                    >
                      Pick Up
                    </button>
                  </div>
                </div>

                {fulfillment === 'delivery' && (
                  <div>
                    <label
                      htmlFor="order-location"
                      className="mb-1.5 block text-[12px] font-medium text-brand-primary"
                    >
                      Delivery Location
                    </label>
                    <input
                      id="order-location"
                      type="text"
                      required
                      maxLength={180}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="City, area, and landmark"
                      className="h-11 w-full hairline-all bg-brand-surface px-3.5 text-[14px] text-brand-primary placeholder:text-brand-secondary/60"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="order-ref"
                    className="mb-1.5 block text-[12px] font-medium text-brand-primary"
                  >
                    Payment Reference / Order Note (optional)
                  </label>
                  <input
                    id="order-ref"
                    type="text"
                    maxLength={120}
                    value={paymentRefNote}
                    onChange={(e) => setPaymentRefNote(e.target.value)}
                    placeholder="MoMo transaction ID or special instructions"
                    className="h-11 w-full hairline-all bg-brand-surface px-3.5 text-[14px] text-brand-primary placeholder:text-brand-secondary/60"
                  />
                </div>

                {/* Signed Math CAPTCHA */}
                <div className="hairline-all bg-brand-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="order-captcha"
                      className="text-[12px] font-medium text-brand-primary"
                    >
                      Verification: {captchaQuestion || 'Loading...'}
                    </label>
                    <button
                      type="button"
                      onClick={loadCaptcha}
                      aria-label="Refresh verification question"
                      className="inline-flex h-7 w-7 items-center justify-center text-brand-secondary hover:text-brand-primary"
                    >
                      <RefreshCw className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    id="order-captcha"
                    type="number"
                    required
                    value={captchaAnswer}
                    onChange={(e) => setCaptchaAnswer(e.target.value)}
                    placeholder="Enter answer"
                    className="mt-2 h-10 w-full hairline-all bg-brand-bg px-3 tabular-nums text-[13px] text-brand-primary"
                  />
                </div>

                {/* Privacy Consent & Notice */}
                <label className="flex items-start gap-2.5 text-[12px] leading-relaxed text-brand-secondary">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    required
                    className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
                  />
                  <span>
                    I consent to sharing my name, phone number, and location strictly to confirm and fulfil this order via WhatsApp. No sensitive details are saved in your browser.
                  </span>
                </label>
              </div>

              {errorMsg && (
                <p
                  role="alert"
                  className="hairline-all bg-brand-surface px-3.5 py-2.5 text-[12px] text-brand-primary"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-12 w-full items-center justify-center gap-2 bg-brand-btn px-6 text-[13px] font-medium tracking-[0.05em] text-brand-btn-text transition-opacity hover:opacity-85 disabled:opacity-50"
              >
                <span>
                  {submitting
                    ? 'Verifying & sending...'
                    : `Place Order · ${formatPrice(subtotal)}`}
                </span>
              </button>

              <p className="text-center text-[11px] text-brand-secondary">
                Totals are verified on our server before sending to WhatsApp.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
