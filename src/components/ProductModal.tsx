import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Minus,
  Plus,
  RotateCw,
  Ruler,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  BRAND_CONFIG,
  CUSTOM_TEE_COLORS,
  buildWhatsAppOrderUrl,
  formatPrice,
  getFirstInStockSize,
  getFirstInStockVariantIndex,
  getVariantDisplayPrice,
  getVariantRegularPrice,
  getVariantSizeStock,
  isVariantInStock,
  isVariantSizeInStock,
  type Product,
  type ShirtSize,
} from '../data/catalog';
import { ShirtMockupView } from './ShirtMockupView';
import { trackWhatsAppTap } from '../utils/analytics';

interface ProductModalProps {
  products: Product[];
  product: Product | null;
  initialVariantIndex?: number;
  onClose: () => void;
  onNavigate: (productId: string, variantIndex?: number) => void;
  onAddToCart: (product: Product, color: string, size: ShirtSize, qty: number) => void;
  onOpenSizeGuide: () => void;
}

export function ProductModal({
  products,
  product,
  initialVariantIndex = 0,
  onClose,
  onNavigate,
  onAddToCart,
  onOpenSizeGuide,
}: ProductModalProps) {
  const [selectedSize, setSelectedSize] = useState<ShirtSize>('L');
  const [variantIdx, setVariantIdx] = useState(initialVariantIndex);
  const [customColor, setCustomColor] = useState<string>('');
  const [side, setSide] = useState<'front' | 'back'>('back');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const preferredIdx =
      initialVariantIndex >= 0 && initialVariantIndex < product.variants.length
        ? initialVariantIndex
        : getFirstInStockVariantIndex(product);
    const activeVariant = product.variants[Math.max(0, preferredIdx)];
    setVariantIdx(Math.max(0, preferredIdx));
    setCustomColor(activeVariant.color);
    setSide(product.defaultSide);
    setSelectedSize(getFirstInStockSize(product, activeVariant, 'L'));
    setQuantity(1);
  }, [product, initialVariantIndex]);

  useEffect(() => {
    if (!product) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      const currentIdx = products.findIndex((p) => p.id === product.id);
      if (event.key === 'ArrowRight') {
        const next = products[(currentIdx + 1) % products.length];
        onNavigate(next.id, 0);
      } else if (event.key === 'ArrowLeft') {
        const prev = products[(currentIdx - 1 + products.length) % products.length];
        onNavigate(prev.id, 0);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [product, products, onClose, onNavigate]);

  if (!product) return null;

  const activeVariant = product.variants[variantIdx] ?? product.variants[0];
  const chosenColor = customColor || activeVariant.color;
  const displayPrice = getVariantDisplayPrice(product, activeVariant);
  const regularPrice = getVariantRegularPrice(product, activeVariant);
  const currentIndex = products.findIndex((p) => p.id === product.id);
  const prevProduct = products[(currentIndex - 1 + products.length) % products.length];
  const nextProduct = products[(currentIndex + 1) % products.length];

  const selectedSizeStock = getVariantSizeStock(activeVariant, selectedSize);
  const selectedSizeInStock = isVariantSizeInStock(activeVariant, selectedSize);

  const primaryWaUrl = buildWhatsAppOrderUrl(
    product,
    selectedSize,
    chosenColor,
    'primary',
    quantity
  );
  const isCustomColorDifferent =
    chosenColor.toLowerCase() !== activeVariant.color.toLowerCase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px] md:p-8"
      onClick={onClose}
    >
      <div
        className="animate-modal-reveal relative grid max-h-[94svh] w-full max-w-5xl grid-cols-1 overflow-y-auto bg-brand-bg text-brand-primary md:grid-cols-12 md:overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product view"
          className="absolute right-3 top-3 z-20 inline-flex h-11 w-11 items-center justify-center bg-brand-bg/95 text-brand-primary transition-opacity duration-200 hover:opacity-70"
        >
          <X className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
        </button>

        {/* Left: Mockup + Front/Back toggle */}
        <div
          className="relative flex flex-col justify-center md:col-span-6"
          style={{ backgroundColor: activeVariant.frameBg }}
        >
          <ShirtMockupView
            variant={activeVariant}
            side={side}
            alt={`${product.name} in ${activeVariant.color}`}
            lazy={false}
            sizes="(max-width: 768px) 94vw, 520px"
          />

          {activeVariant.hasBackMockup && (
            <div className="flex items-center justify-center gap-2 bg-brand-bg/95 py-3 hairline-t">
              <button
                type="button"
                onClick={() => setSide('back')}
                aria-pressed={side === 'back'}
                className={`h-9 px-4 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors ${
                  side === 'back'
                    ? 'bg-brand-btn text-brand-btn-text'
                    : 'hairline-all bg-brand-surface text-brand-primary hover:border-brand-primary'
                }`}
              >
                Back View
              </button>
              <button
                type="button"
                onClick={() => setSide('front')}
                aria-pressed={side === 'front'}
                className={`inline-flex h-9 items-center gap-1.5 px-4 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors ${
                  side === 'front'
                    ? 'bg-brand-btn text-brand-btn-text'
                    : 'hairline-all bg-brand-surface text-brand-primary hover:border-brand-primary'
                }`}
              >
                <RotateCw className="h-3 w-3 stroke-[1.75]" aria-hidden="true" />
                <span>Front View</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Color, Size, Bulk Qty, Add to Bag, WhatsApp */}
        <div className="flex flex-col justify-between p-6 md:col-span-6 md:max-h-[92svh] md:overflow-y-auto md:p-9 lg:p-11">
          <div className="pr-8">
            <p className="text-[12px] tracking-[0.08em] text-brand-secondary">
              {product.scripture ? `${product.scripture} · ` : ''}
              {product.fit}
            </p>

            <h2
              id="product-modal-title"
              className="mt-2 font-display text-[clamp(1.9rem,2.8vw,2.6rem)] font-normal leading-[1.08] tracking-[-0.02em] text-brand-primary"
            >
              {product.name}
            </h2>

            <div className="mt-3 flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-medium text-brand-primary">
                {formatPrice(displayPrice)}
              </span>
              {BRAND_CONFIG.promo.active && (
                <>
                  <span className="text-base text-brand-secondary line-through">
                    {formatPrice(regularPrice)}
                  </span>
                  <span className="text-[12px] font-medium text-brand-secondary">
                    {BRAND_CONFIG.promo.label} · Ends {BRAND_CONFIG.promo.endLabel}
                  </span>
                </>
              )}
            </div>

            <p className="mt-4 text-[14px] leading-[1.68] text-brand-secondary">
              {product.description}
            </p>

            {/* Color selector */}
            <div className="mt-5">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-[12px] font-medium text-brand-primary">
                  T-Shirt Color
                </span>
                <span className="text-[12px] text-brand-secondary">{chosenColor}</span>
              </div>

              {product.variants.length > 1 && (
                <div className="mb-2.5 flex flex-wrap gap-2">
                  {product.variants.map((v, idx) => {
                    const selected = idx === variantIdx && !isCustomColorDifferent;
                    const inStock = isVariantInStock(product, v);
                    return (
                      <button
                        key={v.color}
                        type="button"
                        onClick={() => {
                          setVariantIdx(idx);
                          setCustomColor(v.color);
                          setSelectedSize((curr) => getFirstInStockSize(product, v, curr));
                        }}
                        aria-pressed={selected}
                        className={`inline-flex h-8 items-center gap-2 px-3 text-[12px] font-medium transition-colors ${
                          selected
                            ? 'bg-brand-btn text-brand-btn-text'
                            : 'hairline-all bg-brand-surface text-brand-primary hover:border-brand-primary'
                        } ${!inStock ? 'opacity-55' : ''}`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: v.swatchHex }}
                        />
                        <span>{v.color}</span>
                        {!inStock && (
                          <span className="text-[10px] uppercase tracking-[0.06em] opacity-80">
                            Out of Stock
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {CUSTOM_TEE_COLORS.map((swatch) => {
                  const selected =
                    chosenColor.toLowerCase() === swatch.name.toLowerCase();
                  return (
                    <button
                      key={swatch.name}
                      type="button"
                      onClick={() => {
                        const matchIdx = product.variants.findIndex(
                          (v) => v.color.toLowerCase() === swatch.name.toLowerCase()
                        );
                        if (matchIdx >= 0) {
                          setVariantIdx(matchIdx);
                          setCustomColor(product.variants[matchIdx].color);
                        } else {
                          setCustomColor(swatch.name);
                        }
                      }}
                      aria-label={`Choose ${swatch.name} shirt color`}
                      aria-pressed={selected}
                      title={swatch.name}
                      className={`h-8 w-8 rounded-full border p-0.5 transition-transform duration-200 hover:scale-110 ${
                        selected
                          ? 'border-brand-primary ring-1 ring-brand-primary'
                          : 'border-brand-primary/20'
                      }`}
                    >
                      <span
                        className="block h-full w-full rounded-full border border-black/15"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    </button>
                  );
                })}
              </div>

              {isCustomColorDifferent && (
                <p className="mt-2 text-[11px] text-brand-secondary">
                  Preview shows {activeVariant.color}; your order will request{' '}
                  <strong className="font-medium text-brand-primary">{chosenColor}</strong>.
                </p>
              )}
            </div>

            {/* Size selector M–4XL + Size Guide */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-brand-primary">
                  Size · <span className="font-normal text-brand-secondary">{selectedSize}</span>
                </span>
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-primary underline underline-offset-4 transition-opacity hover:opacity-70"
                >
                  <Ruler className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                  <span>Size Guide</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {product.sizes.map((size) => {
                  const active = size === selectedSize;
                  const sizeAvailable = isVariantSizeInStock(activeVariant, size);
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={!sizeAvailable}
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={active}
                      aria-label={`Size ${size}${sizeAvailable ? '' : ' (Sold out)'}`}
                      className={`h-10 text-[12px] font-medium transition-colors duration-200 ${
                        !sizeAvailable
                          ? 'hairline-all cursor-not-allowed bg-brand-surface/50 text-brand-secondary/50 line-through'
                          : active
                            ? 'bg-brand-btn text-brand-btn-text'
                            : 'hairline-all bg-brand-surface text-brand-primary hover:border-brand-primary'
                      }`}
                    >
                      {size === '2XL' ? 'XXL' : size}
                    </button>
                  );
                })}
              </div>
              {activeVariant.outOfStock ? (
                <p className="mt-2 text-[12px] font-medium text-red-600 dark:text-red-400">
                  {activeVariant.color} is currently out of stock.
                </p>
              ) : (
                selectedSizeStock !== null && (
                  <p className="mt-2 text-[11.5px] text-brand-secondary">
                    {selectedSizeInStock
                      ? `${activeVariant.color} · ${selectedSize}: ${selectedSizeStock} in stock`
                      : `${activeVariant.color} · ${selectedSize}: Out of Stock`}
                  </p>
                )
              )}
            </div>

            {/* Quantity (supports bulk orders) */}
            <div className="mt-5 flex items-center justify-between gap-4">
              <span className="text-[12px] font-medium text-brand-primary">
                Quantity (bulk supported)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="inline-flex h-9 w-9 items-center justify-center hairline-all bg-brand-surface text-brand-primary"
                >
                  <Minus className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={quantity}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (Number.isFinite(parsed)) {
                      setQuantity(Math.min(500, Math.max(1, parsed)));
                    }
                  }}
                  aria-label="Order quantity"
                  className="h-9 w-16 hairline-all bg-brand-surface text-center tabular-nums text-[13px] text-brand-primary"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(500, q + 1))}
                  aria-label="Increase quantity"
                  className="inline-flex h-9 w-9 items-center justify-center hairline-all bg-brand-surface text-brand-primary"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Primary Add to Bag + Direct WhatsApp */}
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={!selectedSizeInStock}
                onClick={() => {
                  onAddToCart(product, chosenColor, selectedSize, quantity);
                  onClose();
                }}
                className="inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap bg-brand-btn px-6 text-[13px] font-medium tracking-[0.05em] text-brand-btn-text transition-opacity duration-200 hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ShoppingBag className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                <span>
                  {selectedSizeInStock
                    ? `Add ${quantity > 1 ? `${quantity} ` : ''}to Bag · ${formatPrice(displayPrice * quantity)}`
                    : activeVariant.outOfStock
                      ? `Out of Stock (${chosenColor})`
                      : `Out of Stock (${chosenColor} · ${selectedSize})`}
                </span>
              </button>

              <a
                href={primaryWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppTap(product)}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap hairline-all bg-brand-surface px-4 text-[12px] font-medium text-brand-primary transition-colors duration-200 hover:border-brand-primary"
              >
                <span>Direct WhatsApp Order ({BRAND_CONFIG.phoneDisplayPrimary})</span>
                <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
              </a>

              <p className="mt-1 text-[11.5px] leading-relaxed text-brand-secondary">
                MoMo: {BRAND_CONFIG.payment.accountNumber} ({BRAND_CONFIG.payment.accountName}) — reference your name when paying.
                <br />
                Delivery days: <span className="font-medium text-brand-primary">{BRAND_CONFIG.deliveryDays}</span>.
              </p>
            </div>
          </div>

          {/* Prev / Next navigation */}
          <div className="mt-6 flex items-center justify-between hairline-t pt-4 text-[12px] text-brand-secondary">
            <button
              type="button"
              onClick={() => onNavigate(prevProduct.id, 0)}
              className="inline-flex items-center gap-2 py-1 font-medium transition-colors duration-200 hover:text-brand-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <span className="tabular-nums">
              {String(currentIndex + 1).padStart(2, '0')} / {products.length}
            </span>

            <button
              type="button"
              onClick={() => onNavigate(nextProduct.id, 0)}
              className="inline-flex items-center gap-2 py-1 font-medium transition-colors duration-200 hover:text-brand-primary"
            >
              <span>Next</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
