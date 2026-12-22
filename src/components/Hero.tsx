import { useRef, useState } from 'react';
import { ArrowDown, RotateCw } from 'lucide-react';
import {
  BRAND_CONFIG,
  PRODUCTS,
  formatPrice,
  getDisplayPrice,
} from '../data/catalog';
import { useScrollParallax } from '../hooks/useMotion';
import { ShirtMockupView } from './ShirtMockupView';

interface HeroProps {
  onSelectProduct: (productId: string) => void;
  ready: boolean;
}

export function Hero({ onSelectProduct, ready }: HeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const parallaxY = useScrollParallax(sectionRef, -26);
  const [heroSide, setHeroSide] = useState<'back' | 'front'>('back');

  const heroProduct =
    PRODUCTS.find((p) => p.id === BRAND_CONFIG.hero.productId) ?? PRODUCTS[0];
  const heroVariant = heroProduct.variants[0];
  const displayPrice = getDisplayPrice(heroProduct);

  return (
    <section
      id="top"
      ref={sectionRef}
      className="surface-paper relative flex min-h-[100svh] w-full items-center overflow-x-clip bg-brand-bg pt-24 pb-16 md:pt-28 md:pb-20"
    >
      {/* Breathing soft neutral spotlight illumination */}
      <div
        aria-hidden="true"
        className="hero-spotlight animate-spotlight-pulse pointer-events-none absolute inset-0"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-6 md:px-10 lg:grid-cols-12 lg:gap-12 lg:px-12">
        {/* Left: Confident editorial typography */}
        <div className="order-2 flex flex-col items-start lg:order-1 lg:col-span-6">
          <p
            style={{ animationDelay: ready ? '80ms' : '0ms' }}
            className="animate-rise-in mb-5 text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary"
          >
            {BRAND_CONFIG.hero.eyebrow}
          </p>

          <h1
            style={{ animationDelay: ready ? '160ms' : '0ms' }}
            className="animate-rise-in font-display text-[clamp(2.8rem,5.2vw,5rem)] font-normal leading-[1.03] tracking-[-0.025em] text-brand-primary"
          >
            {BRAND_CONFIG.hero.headline}
          </h1>

          <p
            style={{ animationDelay: ready ? '240ms' : '0ms' }}
            className="animate-rise-in mt-6 max-w-md text-[15px] leading-[1.7] text-brand-secondary md:text-[16px]"
          >
            {BRAND_CONFIG.hero.subline}
          </p>

          {/* Promo price readout */}
          <div
            style={{ animationDelay: ready ? '300ms' : '0ms' }}
            className="animate-rise-in mt-5 flex items-baseline gap-3 tabular-nums text-[14px]"
          >
            <span className="font-medium text-brand-primary">
              {formatPrice(displayPrice)}
            </span>
            {BRAND_CONFIG.promo.active && (
              <>
                <span className="text-brand-secondary line-through">
                  {formatPrice(heroProduct.regularPrice)}
                </span>
                <span className="text-[12px] text-brand-secondary">
                  Ends {BRAND_CONFIG.promo.endLabel}
                </span>
              </>
            )}
          </div>

          <div
            style={{ animationDelay: ready ? '360ms' : '0ms' }}
            className="animate-rise-in mt-8 flex flex-wrap items-center gap-6"
          >
            <a
              href="#collection"
              className="inline-flex h-12 items-center justify-center whitespace-nowrap bg-brand-btn px-8 text-[13px] font-medium tracking-[0.06em] text-brand-btn-text transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90"
            >
              {BRAND_CONFIG.hero.ctaLabel}
            </a>

            <button
              type="button"
              onClick={() => onSelectProduct(heroProduct.id)}
              className="group inline-flex h-12 items-center gap-2 whitespace-nowrap text-[13px] font-medium text-brand-primary"
            >
              <span className="border-b border-brand-primary/35 pb-0.5 transition-colors duration-200 group-hover:border-brand-primary">
                Inspect {heroProduct.name}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Standout real uploaded mockup with soft spotlight & front/back flip */}
        <div className="order-1 flex w-full justify-center lg:order-2 lg:col-span-6 lg:justify-end">
          <div
            style={{ transform: `translate3d(0, ${parallaxY}px, 0)` }}
            className="relative w-full max-w-[500px] lg:max-w-[560px] will-change-transform"
          >
            <div className="animate-float-slow relative">
              <div
                className="group relative hairline-all overflow-hidden bg-brand-surface shadow-[0_24px_64px_-32px_rgba(20,20,19,0.22)]"
                onMouseEnter={() => setHeroSide('front')}
                onMouseLeave={() => setHeroSide('back')}
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(heroProduct.id)}
                  aria-label={`View ${heroProduct.name} details`}
                  className="block w-full text-left focus-visible:outline-2"
                >
                  <ShirtMockupView
                    variant={heroVariant}
                    side={heroSide}
                    alt={heroProduct.name}
                    lazy={false}
                    priority={true}
                    sizes="(max-width: 1024px) 92vw, 560px"
                    className="animate-hero-zoom"
                  />
                </button>

                {heroVariant.hasBackMockup && (
                  <button
                    type="button"
                    onClick={() =>
                      setHeroSide((s) => (s === 'back' ? 'front' : 'back'))
                    }
                    aria-label={
                      heroSide === 'back'
                        ? 'Show front of shirt'
                        : 'Show back of shirt'
                    }
                    className="absolute bottom-3.5 right-3.5 z-10 inline-flex h-10 items-center gap-1.5 bg-brand-btn/92 px-3.5 text-[11px] font-medium tracking-[0.06em] uppercase text-brand-btn-text backdrop-blur-sm transition-opacity duration-200 hover:bg-brand-btn"
                  >
                    <RotateCw className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                    <span>{heroSide === 'back' ? 'Front' : 'Back'}</span>
                  </button>
                )}
              </div>

              <div className="mt-3.5 flex items-baseline justify-between gap-4 text-[12px] text-brand-secondary">
                <span className="font-medium text-brand-primary">
                  {heroProduct.name}
                </span>
                <span className="tabular-nums">
                  {heroVariant.color} · {heroSide === 'back' ? 'Back view' : 'Front view'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle scroll cue */}
      <a
        href="#drop"
        aria-label="Scroll to Featured Drop"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[12px] tracking-[0.08em] text-brand-secondary transition-colors duration-200 hover:text-brand-primary lg:inline-flex"
      >
        <span>Explore Drop</span>
        <ArrowDown className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
      </a>
    </section>
  );
}
