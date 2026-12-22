import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  BRAND_CONFIG,
  formatPrice,
  getDisplayPrice,
  type Product,
} from '../data/catalog';
import { ShirtMockupView } from './ShirtMockupView';

interface TeeCarouselProps {
  products: Product[];
  onSelectProduct: (productId: string, variantIndex: number) => void;
}

export function TeeCarousel({ products, onSelectProduct }: TeeCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Pick a varied lineup for the continuous swiping showcase (duplicated once for seamless loop)
  const showcaseItems = products.slice(0, 12);
  const loopedItems = [...showcaseItems, ...showcaseItems];

  const nudge = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * 340,
      behavior: 'smooth',
    });
  };

  return (
    <section
      aria-label="Swiping T-shirt showcase"
      className="relative overflow-hidden bg-brand-surface hairline-b py-16 md:py-20"
    >
      <div className="mx-auto mb-8 flex max-w-7xl items-end justify-between gap-6 px-6 md:px-10 lg:px-12">
        <div>
          <p className="text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary">
            In Rotation · {products.length} Designs
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-normal leading-[1.1] tracking-[-0.02em] text-brand-primary">
            Explore the lineup in motion.
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label="Scroll carousel left"
            className="inline-flex h-10 w-10 items-center justify-center hairline-all bg-brand-bg text-brand-primary transition-colors hover:bg-brand-btn hover:text-brand-btn-text"
          >
            <ChevronLeft className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label="Scroll carousel right"
            className="inline-flex h-10 w-10 items-center justify-center hairline-all bg-brand-bg text-brand-primary transition-colors hover:bg-brand-btn hover:text-brand-btn-text"
          >
            <ChevronRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Continuous auto-swiping horizontal track (pauses on hover/focus, respects reduced motion) */}
      <div
        ref={scrollerRef}
        className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="animate-carousel-swipe flex w-max items-stretch gap-5 px-6 md:gap-6 md:px-10">
          {loopedItems.map((product, idx) => {
            const variant = product.variants[0];
            const isClone = idx >= showcaseItems.length;
            return (
              <button
                key={`${product.id}-${idx}`}
                type="button"
                aria-hidden={isClone}
                tabIndex={isClone ? -1 : 0}
                onClick={() => onSelectProduct(product.id, 0)}
                className="group flex w-[235px] shrink-0 flex-col text-left transition-transform duration-300 hover:-translate-y-1 sm:w-[270px]"
              >
                <div className="overflow-hidden hairline-all w-full">
                  <ShirtMockupView
                    variant={variant}
                    side={product.defaultSide}
                    alt={product.name}
                    lazy={true}
                    sizes="(max-width: 640px) 235px, 270px"
                    className="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="truncate font-display text-[17px] font-normal text-brand-primary">
                    {product.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-[12px] font-medium text-brand-primary">
                    {formatPrice(getDisplayPrice(product))}
                  </span>
                </div>
                <span className="mt-0.5 text-[11px] text-brand-secondary">
                  {variant.color}
                  {BRAND_CONFIG.promo.active ? ` · was ${formatPrice(product.regularPrice)}` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
