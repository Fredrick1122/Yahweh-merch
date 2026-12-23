import { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Plus, RotateCw, Ruler } from 'lucide-react';
import {
  BRAND_CONFIG,
  buildWhatsAppOrderUrl,
  formatPrice,
  getFirstInStockSize,
  getFirstInStockVariantIndex,
  getVariantDisplayPrice,
  getVariantRegularPrice,
  isVariantInStock,
  type Product,
  type ShirtSize,
} from '../data/catalog';
import { useInView } from '../hooks/useMotion';
import { ShirtMockupView } from './ShirtMockupView';
import { trackWhatsAppTap } from '../utils/analytics';

interface CollectionGridProps {
  products: Product[];
  onSelectProduct: (productId: string, variantIndex: number) => void;
  onAddToCart: (product: Product, color: string, size: ShirtSize, qty: number) => void;
  onOpenSizeGuide: () => void;
}

const COLOR_FILTERS = ['All', 'Black', 'White', 'Cream', 'Brown', 'Red', 'Green', 'Burgundy'] as const;

function matchesColorFilter(product: Product, filter: string): boolean {
  if (filter === 'All') return true;
  return product.variants.some((v) =>
    v.color.toLowerCase().includes(filter.toLowerCase())
  );
}

function CollectionCard({
  product,
  index,
  onSelect,
  onAddToCart,
}: {
  product: Product;
  index: number;
  onSelect: (productId: string, variantIndex: number) => void;
  onAddToCart: (product: Product, color: string, size: ShirtSize, qty: number) => void;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const visible = useInView(cardRef, { threshold: 0.06 });
  const [variantIdx, setVariantIdx] = useState(() => getFirstInStockVariantIndex(product));
  const [flipped, setFlipped] = useState(false);

  const safeIdx = Math.min(variantIdx, Math.max(0, product.variants.length - 1));
  const variant = product.variants[safeIdx] ?? product.variants[0];
  const defaultSide = product.defaultSide;
  const activeSide: 'front' | 'back' = flipped
    ? defaultSide === 'back'
      ? 'front'
      : 'back'
    : defaultSide;

  const displayPrice = getVariantDisplayPrice(product, variant);
  const regularPrice = getVariantRegularPrice(product, variant);
  const variantAvailable = isVariantInStock(product, variant);
  const defaultSize = getFirstInStockSize(product, variant, 'L');

  return (
    <article
      ref={cardRef}
      style={{ transitionDelay: `${Math.min((index % 3) * 60, 180)}ms` }}
      className={`reveal-fade flex flex-col ${visible ? 'is-visible' : ''}`}
    >
      <div
        className="group relative overflow-hidden hairline-all"
        onMouseEnter={() => {
          if (variant.hasBackMockup) setFlipped(true);
        }}
        onMouseLeave={() => {
          setFlipped(false);
        }}
      >
        <button
          type="button"
          onClick={() => onSelect(product.id, safeIdx)}
          aria-label={`Open larger view of ${product.name} in ${variant.color}`}
          className="block w-full text-left focus-visible:outline-2"
        >
          <ShirtMockupView
            variant={variant}
            side={activeSide}
            alt={`${product.name} in ${variant.color}`}
            lazy={true}
            sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 31vw"
          />
        </button>

        {!variantAvailable && (
          <span className="pointer-events-none absolute left-3 top-3 z-10 bg-black/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] text-white">
            Out of Stock
          </span>
        )}

        {variant.hasBackMockup && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFlipped((prev) => !prev);
            }}
            aria-label={`Flip ${product.name} to ${
              activeSide === 'back' ? 'front' : 'back'
            } view`}
            aria-pressed={flipped}
            className="absolute bottom-3 right-3 z-10 inline-flex h-9 items-center gap-1.5 bg-brand-btn/90 px-3 text-[11px] font-medium tracking-[0.06em] uppercase text-brand-btn-text backdrop-blur-sm transition-colors duration-200 hover:bg-brand-btn"
          >
            <RotateCw
              className={`h-3 w-3 stroke-[1.75] transition-transform duration-300 ${
                flipped ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
            <span>Flip</span>
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelect(product.id, safeIdx)}
            className="text-left font-display text-[20px] font-normal leading-snug text-brand-primary transition-opacity duration-200 hover:opacity-70"
          >
            {product.name}
          </button>

          <div className="flex shrink-0 items-baseline gap-2 tabular-nums">
            <span className="text-[14px] font-medium text-brand-primary">
              {formatPrice(displayPrice)}
            </span>
            {BRAND_CONFIG.promo.active && (
              <span className="text-[12px] text-brand-secondary line-through">
                {formatPrice(regularPrice)}
              </span>
            )}
          </div>
        </div>

        <p className="text-[12px] text-brand-secondary">
          {product.scripture ? `${product.scripture} · ` : ''}
          {variant.color}
          {!variantAvailable ? ' · Out of Stock' : ''}
          {variant.hasBackMockup ? ` · ${activeSide === 'back' ? 'Back' : 'Front'}` : ''}
          {product.isCustom ? ' · New Stock' : ''}
        </p>

        {product.variants.length > 1 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {product.variants.map((v, vIdx) => {
              const isSelected = vIdx === safeIdx;
              const inStock = isVariantInStock(product, v);
              return (
                <button
                  key={v.color}
                  type="button"
                  onClick={() => {
                    setVariantIdx(vIdx);
                    setFlipped(false);
                  }}
                  title={inStock ? v.color : `${v.color} (Out of Stock)`}
                  aria-label={`View ${product.name} in ${v.color}${inStock ? '' : ' (Out of Stock)'}`}
                  aria-pressed={isSelected}
                  className={`relative h-6 w-6 rounded-full border p-0.5 transition-transform duration-200 hover:scale-110 ${
                    isSelected
                      ? 'border-brand-primary ring-1 ring-brand-primary'
                      : 'border-brand-primary/20'
                  } ${!inStock ? 'opacity-45' : ''}`}
                >
                  <span
                    className="block h-full w-full rounded-full border border-black/15"
                    style={{ backgroundColor: v.swatchHex }}
                  />
                  {!inStock && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 top-1/2 h-[1.5px] w-full -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-red-600"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 hairline-t pt-3">
          <button
            type="button"
            disabled={!variantAvailable}
            onClick={() => onAddToCart(product, variant.color, defaultSize, 1)}
            className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-medium text-brand-primary transition-opacity duration-200 hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {variantAvailable ? (
              <>
                <Plus className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                <span>Add to Bag</span>
              </>
            ) : (
              <span>Out of Stock</span>
            )}
          </button>

          <a
            href={buildWhatsAppOrderUrl(product, defaultSize, variant.color)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppTap(product)}
            className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-medium text-brand-secondary transition-colors duration-200 hover:text-brand-primary"
          >
            <span>WhatsApp</span>
            <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

export function CollectionGrid({
  products,
  onSelectProduct,
  onAddToCart,
  onOpenSizeGuide,
}: CollectionGridProps) {
  const [activeFilter, setActiveFilter] = useState<(typeof COLOR_FILTERS)[number]>('All');

  const filteredProducts = useMemo(
    () => products.filter((p) => matchesColorFilter(p, activeFilter)),
    [products, activeFilter]
  );

  return (
    <section id="collection" className="surface-linen bg-brand-bg py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-6 md:px-10 lg:px-12">
        <div className="mb-10 flex flex-col justify-between gap-6 hairline-b pb-8 md:flex-row md:items-end">
          <div>
            <p className="text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary">
              The Collection · {filteredProducts.length} Designs
            </p>
            <h2 className="mt-3 font-display text-[clamp(2.2rem,4vw,3.5rem)] font-normal leading-[1.06] tracking-[-0.02em] text-brand-primary">
              All {BRAND_CONFIG.name} Tees.
            </h2>
          </div>

          <div className="flex flex-col items-start gap-3 md:items-end">
            <p className="max-w-sm text-[14px] leading-[1.6] text-brand-secondary md:text-right">
              Hover or tap Flip to switch between front and back. Add single or bulk quantities to your bag, or click any shirt for full options.
            </p>
            <button
              type="button"
              onClick={onOpenSizeGuide}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-primary underline underline-offset-4 transition-opacity hover:opacity-70"
            >
              <Ruler className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
              <span>Size Guide</span>
            </button>
          </div>
        </div>

        <div
          className="mb-12 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter collection by T-shirt color"
        >
          {COLOR_FILTERS.map((filter) => {
            const active = filter === activeFilter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                aria-pressed={active}
                className={`h-9 shrink-0 whitespace-nowrap px-4 text-[12px] font-medium transition-colors duration-200 ${
                  active
                    ? 'bg-brand-btn text-brand-btn-text'
                    : 'hairline-all bg-brand-surface text-brand-secondary hover:text-brand-primary'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-10 lg:gap-y-16">
          {filteredProducts.map((product, index) => (
            <CollectionCard
              key={product.id}
              product={product}
              index={index}
              onSelect={onSelectProduct}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
