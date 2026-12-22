import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCw, Ruler } from 'lucide-react';
import {
  BRAND_CONFIG,
  PRODUCTS,
  buildWhatsAppOrderUrl,
  formatPrice,
  getDisplayPrice,
  type Product,
  type ShirtSize,
} from '../data/catalog';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import { ShirtMockupView } from './ShirtMockupView';

interface FeaturedDropProps {
  onSelectProduct: (productId: string, variantIndex?: number) => void;
  onOpenSizeGuide: () => void;
}

const FEATURED_PRODUCTS: Product[] = PRODUCTS.filter((p) => p.featured).slice(0, 3);

export function FeaturedDrop({
  onSelectProduct,
  onOpenSizeGuide,
}: FeaturedDropProps) {
  const reducedMotion = usePrefersReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, ShirtSize>>(() =>
    Object.fromEntries(FEATURED_PRODUCTS.map((p) => [p.id, 'L' as ShirtSize]))
  );
  const [selectedVariants, setSelectedVariants] = useState<Record<string, number>>(() =>
    Object.fromEntries(FEATURED_PRODUCTS.map((p) => [p.id, 0]))
  );
  const [sides, setSides] = useState<Record<string, 'front' | 'back'>>(() =>
    Object.fromEntries(FEATURED_PRODUCTS.map((p) => [p.id, p.defaultSide]))
  );

  useEffect(() => {
    if (reducedMotion) return;

    let rafId = 0;

    const updateFromScroll = () => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return;

      const progress = Math.max(0, Math.min(1, -rect.top / scrollable));
      const nextIndex = Math.min(
        FEATURED_PRODUCTS.length - 1,
        Math.floor(progress * FEATURED_PRODUCTS.length)
      );
      setActiveIndex(nextIndex);
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const jumpToSlide = (index: number) => {
    setActiveIndex(index);
    const el = trackRef.current;
    if (!el) return;
    const scrollable = el.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return;
    const targetTop =
      el.offsetTop + (index / Math.max(1, FEATURED_PRODUCTS.length - 1)) * scrollable;
    window.scrollTo({
      top: Math.max(
        el.offsetTop,
        targetTop - (index === FEATURED_PRODUCTS.length - 1 ? 8 : 0)
      ),
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const setProductSize = (productId: string, size: ShirtSize) => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
  };

  const setProductVariant = (productId: string, variantIdx: number) => {
    setSelectedVariants((prev) => ({ ...prev, [productId]: variantIdx }));
  };

  const toggleSide = (productId: string) => {
    setSides((prev) => ({
      ...prev,
      [productId]: prev[productId] === 'back' ? 'front' : 'back',
    }));
  };

  return (
    <section id="drop" className="relative bg-brand-surface hairline-t hairline-b">
      {/* Desktop scroll-driven showcase of 3 shirts, one at a time */}
      {!reducedMotion && (
        <div
          ref={trackRef}
          className="relative hidden lg:block"
          style={{ height: `${FEATURED_PRODUCTS.length * 92}vh` }}
        >
          <div className="sticky top-0 flex h-[100svh] w-full items-center pt-16">
            <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-10 px-12">
              {/* Left: Index controls */}
              <div className="col-span-4 flex flex-col justify-between self-stretch py-14">
                <div>
                  <p className="text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary">
                    Featured Drop
                  </p>
                  <h2 className="mt-3 font-display text-[clamp(2rem,2.7vw,2.65rem)] font-normal leading-[1.1] tracking-[-0.02em] text-brand-primary">
                    Three signature pieces.
                  </h2>
                </div>

                <div className="my-auto flex flex-col gap-5">
                  {FEATURED_PRODUCTS.map((product, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => jumpToSlide(idx)}
                        className={`group flex items-baseline gap-4 border-b pb-4 text-left transition-colors duration-300 ${
                          isActive
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-brand-primary/12 text-brand-secondary hover:text-brand-primary'
                        }`}
                      >
                        <span className="tabular-nums text-[12px] tracking-[0.12em]">
                          0{idx + 1}
                        </span>
                        <span className="flex flex-1 items-baseline justify-between gap-3">
                          <span className="font-display text-xl font-normal">
                            {product.name}
                          </span>
                          <span className="tabular-nums text-[13px]">
                            {formatPrice(getDisplayPrice(product))}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="tabular-nums text-[12px] tracking-[0.1em] text-brand-secondary">
                  0{activeIndex + 1} / 0{FEATURED_PRODUCTS.length} · Scroll to advance
                </p>
              </div>

              {/* Center: Single featured mockup with front/back flip */}
              <div className="relative col-span-5 flex items-center justify-center">
                <div className="relative aspect-[1.12/1] w-full max-w-[520px]">
                  {FEATURED_PRODUCTS.map((product, idx) => {
                    const isActive = idx === activeIndex;
                    const variantIdx = selectedVariants[product.id] ?? 0;
                    const variant = product.variants[variantIdx] ?? product.variants[0];
                    const side = sides[product.id] ?? 'back';

                    return (
                      <div
                        key={product.id}
                        aria-hidden={!isActive}
                        className={`absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isActive
                            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                            : idx < activeIndex
                              ? 'pointer-events-none -translate-y-7 scale-[0.97] opacity-0'
                              : 'pointer-events-none translate-y-7 scale-[0.97] opacity-0'
                        }`}
                        onMouseEnter={() => {
                          if (variant.hasBackMockup) {
                            setSides((prev) => ({ ...prev, [product.id]: 'front' }));
                          }
                        }}
                        onMouseLeave={() => {
                          setSides((prev) => ({
                            ...prev,
                            [product.id]: product.defaultSide,
                          }));
                        }}
                      >
                        <button
                          type="button"
                          tabIndex={isActive ? 0 : -1}
                          onClick={() => onSelectProduct(product.id, variantIdx)}
                          aria-label={`Open details for ${product.name}`}
                          className="block w-full overflow-hidden hairline-all focus-visible:outline-2"
                        >
                          <ShirtMockupView
                            variant={variant}
                            side={side}
                            alt={`${product.name} in ${variant.color}`}
                            lazy={true}
                            sizes="(max-width: 1280px) 42vw, 520px"
                          />
                        </button>

                        {variant.hasBackMockup && (
                          <button
                            type="button"
                            tabIndex={isActive ? 0 : -1}
                            onClick={() => toggleSide(product.id)}
                            aria-label={`Flip ${product.name} to ${
                              side === 'back' ? 'front' : 'back'
                            }`}
                            className="absolute bottom-3 right-3 z-10 inline-flex h-10 items-center gap-1.5 bg-brand-btn/92 px-3 text-[11px] font-medium tracking-[0.06em] uppercase text-brand-btn-text transition-opacity duration-200 hover:bg-brand-btn"
                          >
                            <RotateCw className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                            <span>Flip</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Details, color picker, sizes M–4XL, Size Guide & WhatsApp */}
              <div className="relative col-span-3 min-h-[400px]">
                {FEATURED_PRODUCTS.map((product, idx) => {
                  const isActive = idx === activeIndex;
                  const size = selectedSizes[product.id] ?? 'L';
                  const variantIdx = selectedVariants[product.id] ?? 0;
                  const variant = product.variants[variantIdx] ?? product.variants[0];

                  return (
                    <div
                      key={product.id}
                      aria-hidden={!isActive}
                      className={`absolute inset-x-0 top-1/2 -translate-y-1/2 transition-all duration-500 ease-out ${
                        isActive
                          ? 'pointer-events-auto opacity-100'
                          : 'pointer-events-none translate-y-[-46%] opacity-0'
                      }`}
                    >
                      <p className="text-[12px] tracking-[0.06em] text-brand-secondary">
                        {product.scripture ?? product.category} · {variant.color}
                      </p>

                      <h3 className="mt-2 font-display text-3xl font-normal leading-[1.12] text-brand-primary">
                        {product.name}
                      </h3>

                      <div className="mt-2.5 flex items-baseline gap-2.5 tabular-nums">
                        <span className="text-lg font-medium text-brand-primary">
                          {formatPrice(getDisplayPrice(product))}
                        </span>
                        {BRAND_CONFIG.promo.active && (
                          <span className="text-sm text-brand-secondary line-through">
                            {formatPrice(product.regularPrice)}
                          </span>
                        )}
                      </div>

                      <p className="mt-3.5 text-[13.5px] leading-[1.65] text-brand-secondary">
                        {product.description}
                      </p>

                      {product.variants.length > 1 && (
                        <div className="mt-4">
                          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
                            Color: {variant.color}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {product.variants.map((v, vIdx) => (
                              <button
                                key={v.color}
                                type="button"
                                tabIndex={isActive ? 0 : -1}
                                onClick={() => setProductVariant(product.id, vIdx)}
                                aria-label={`Select ${v.color}`}
                                aria-pressed={vIdx === variantIdx}
                                className={`h-7 w-7 rounded-full border p-0.5 transition-transform duration-200 hover:scale-110 ${
                                  vIdx === variantIdx
                                    ? 'border-brand-primary ring-1 ring-brand-primary'
                                    : 'border-brand-primary/20'
                                }`}
                              >
                                <span
                                  className="block h-full w-full rounded-full border border-black/10"
                                  style={{ backgroundColor: v.swatchHex }}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="mt-5">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
                            Size
                          </span>
                          <button
                            type="button"
                            tabIndex={isActive ? 0 : -1}
                            onClick={onOpenSizeGuide}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-primary underline underline-offset-4 transition-opacity hover:opacity-70"
                          >
                            <Ruler className="h-3 w-3 stroke-[1.5]" aria-hidden="true" />
                            <span>Size Guide</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          {product.sizes.map((s) => {
                            const selected = s === size;
                            return (
                              <button
                                key={s}
                                type="button"
                                tabIndex={isActive ? 0 : -1}
                                onClick={() => setProductSize(product.id, s)}
                                className={`h-9 text-[12px] font-medium transition-colors duration-200 ${
                                  selected
                                    ? 'bg-brand-btn text-brand-btn-text'
                                    : 'hairline-all text-brand-primary hover:border-brand-primary'
                                }`}
                              >
                                {s}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mt-6 flex flex-col gap-2.5">
                        <a
                          href={buildWhatsAppOrderUrl(product, size, variant.color)}
                          target="_blank"
                          rel="noopener noreferrer"
                          tabIndex={isActive ? 0 : -1}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap bg-brand-btn px-5 text-[12px] font-medium tracking-[0.05em] text-brand-btn-text transition-opacity duration-200 hover:opacity-85"
                        >
                          <span>Order on WhatsApp</span>
                          <ArrowUpRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                        </a>

                        <button
                          type="button"
                          tabIndex={isActive ? 0 : -1}
                          onClick={() => onSelectProduct(product.id, variantIdx)}
                          className="h-9 text-left text-[12px] font-medium text-brand-secondary underline-offset-4 transition-colors duration-200 hover:text-brand-primary hover:underline"
                        >
                          View larger preview
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile / tablet & reduced-motion stacked showcase */}
      <div
        className={`mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-24 ${
          reducedMotion ? 'block' : 'lg:hidden'
        }`}
      >
        <div className="mb-12">
          <p className="text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary">
            Featured Drop
          </p>
          <h2 className="mt-3 font-display text-[clamp(2.1rem,5vw,3rem)] font-normal leading-[1.08] tracking-[-0.02em] text-brand-primary">
            Three signature pieces.
          </h2>
        </div>

        <div className="flex flex-col gap-20">
          {FEATURED_PRODUCTS.map((product, idx) => {
            const size = selectedSizes[product.id] ?? 'L';
            const variantIdx = selectedVariants[product.id] ?? 0;
            const variant = product.variants[variantIdx] ?? product.variants[0];
            const side = sides[product.id] ?? product.defaultSide;

            return (
              <article
                key={product.id}
                className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-10"
              >
                <div className="relative hairline-all overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id, variantIdx)}
                    aria-label={`View ${product.name} details`}
                    className="block w-full"
                  >
                    <ShirtMockupView
                      variant={variant}
                      side={side}
                      alt={`${product.name} in ${variant.color}`}
                      lazy={true}
                      sizes="(max-width: 768px) 92vw, 46vw"
                    />
                  </button>

                  {variant.hasBackMockup && (
                    <button
                      type="button"
                      onClick={() => toggleSide(product.id)}
                      className="absolute bottom-3 right-3 z-10 inline-flex h-10 items-center gap-1.5 bg-brand-btn/92 px-3.5 text-[11px] font-medium tracking-[0.06em] uppercase text-brand-btn-text"
                    >
                      <RotateCw className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                      <span>Flip</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col items-start">
                  <p className="tabular-nums text-[12px] tracking-[0.1em] text-brand-secondary">
                    0{idx + 1} / 0{FEATURED_PRODUCTS.length} · {variant.color}
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-normal text-brand-primary">
                    {product.name}
                  </h3>
                  <div className="mt-2 flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-lg font-medium text-brand-primary">
                      {formatPrice(getDisplayPrice(product))}
                    </span>
                    {BRAND_CONFIG.promo.active && (
                      <span className="text-sm text-brand-secondary line-through">
                        {formatPrice(product.regularPrice)}
                      </span>
                    )}
                  </div>
                  <p className="mt-3.5 max-w-md text-[15px] leading-[1.68] text-brand-secondary">
                    {product.description}
                  </p>

                  {product.variants.length > 1 && (
                    <div className="mt-4 flex items-center gap-2">
                      {product.variants.map((v, vIdx) => (
                        <button
                          key={v.color}
                          type="button"
                          onClick={() => setProductVariant(product.id, vIdx)}
                          aria-label={`Select ${v.color}`}
                          className={`h-8 w-8 rounded-full border p-0.5 ${
                            vIdx === variantIdx
                              ? 'border-brand-primary ring-1 ring-brand-primary'
                              : 'border-brand-primary/20'
                          }`}
                        >
                          <span
                            className="block h-full w-full rounded-full border border-black/10"
                            style={{ backgroundColor: v.swatchHex }}
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 w-full max-w-sm">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[12px] text-brand-secondary">Size</span>
                      <button
                        type="button"
                        onClick={onOpenSizeGuide}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-primary underline underline-offset-4"
                      >
                        <Ruler className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                        <span>Size Guide</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {product.sizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setProductSize(product.id, s)}
                          className={`h-11 text-[12px] font-medium transition-colors duration-200 ${
                            s === size
                              ? 'bg-brand-btn text-brand-btn-text'
                              : 'hairline-all text-brand-primary'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <a
                    href={buildWhatsAppOrderUrl(product, size, variant.color)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 bg-brand-btn px-6 text-[13px] font-medium tracking-[0.05em] text-brand-btn-text sm:w-auto"
                  >
                    <span>Order on WhatsApp</span>
                    <ArrowUpRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
