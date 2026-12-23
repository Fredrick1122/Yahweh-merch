import { useEffect, useRef, useState } from 'react';
import { Shirt } from 'lucide-react';
import type { ColorVariant } from '../data/catalog';

interface ShirtMockupViewProps {
  variant: ColorVariant;
  side: 'front' | 'back';
  alt: string;
  lazy?: boolean;
  /** True ONLY for the above-the-fold Hero image */
  priority?: boolean;
  /** Responsive sizes hint so phones download 480w and desktop 800w–1200w */
  sizes?: string;
  className?: string;
}

function getSliceTransform(
  layout: ColorVariant['sheetLayout'],
  side: 'front' | 'back'
): string {
  if (side === 'front') {
    switch (layout) {
      case 'stacked-200':
        return 'translate3d(0, -1.2%, 0)';
      case 'stacked-178':
        return 'translate3d(0, -0.5%, 0)';
      case 'stacked-179':
      default:
        return 'translate3d(0, -0.5%, 0)';
    }
  }

  switch (layout) {
    case 'stacked-200':
      return 'translate3d(0, -53.8%, 0)';
    case 'stacked-178':
      return 'translate3d(0, -49.5%, 0)';
    case 'stacked-179':
    default:
      return 'translate3d(0, -50.2%, 0)';
  }
}

export function ShirtMockupView({
  variant,
  side,
  alt,
  lazy = true,
  priority = false,
  sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 33vw',
  className = '',
}: ShirtMockupViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [hasFlipped, setHasFlipped] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(!lazy || priority);

  // Reset error & loaded flags only when the image source actually changes
  useEffect(() => {
    setFailed(false);
    setLoaded(false);
    setHasFlipped(false);
  }, [variant.image]);

  // Mount secondary side only after the user flips/hovers so initial DOM stays lightweight
  useEffect(() => {
    if (side === 'front' && variant.hasBackMockup) {
      setHasFlipped(true);
    }
  }, [side, variant.hasBackMockup]);

  // Proximity observer for lazy images so slow mobile connections only fetch near-viewport cards
  useEffect(() => {
    if (shouldLoad || !lazy || priority) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '320px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lazy, priority, shouldLoad]);

  const resolvedSrcSet = priority
    ? variant.heroSrcSet ?? variant.srcSet
    : variant.srcSet;

  const missingImage =
    failed || !variant.image || variant.image.toLowerCase().startsWith('blob:');

  if (missingImage) {
    return (
      <div
        ref={containerRef}
        className={`flex aspect-[1.12/1] w-full flex-col items-center justify-center gap-3 p-6 text-center ${className}`}
        style={{ backgroundColor: variant.swatchHex === '#FFFFFF' ? '#EAE9E5' : variant.swatchHex }}
        role="img"
        aria-label={alt}
      >
        <Shirt
          className={`h-10 w-10 stroke-[1.2] ${
            variant.swatchHex === '#FFFFFF' ? 'text-black/60' : 'text-white/80'
          }`}
          aria-hidden="true"
        />
        <span
          className={`max-w-[200px] text-[11px] font-medium uppercase tracking-[0.12em] ${
            variant.swatchHex === '#FFFFFF' ? 'text-black/75' : 'text-white/85'
          }`}
        >
          {alt}
        </span>
      </div>
    );
  }

  if (variant.sheetLayout === 'single') {
    return (
      <div
        ref={containerRef}
        className={`relative aspect-[1.12/1] w-full overflow-hidden bg-brand-surface ${
          !loaded ? 'image-skeleton' : ''
        } ${className}`}
      >
        {shouldLoad && (
          <img
            src={variant.image}
            srcSet={resolvedSrcSet}
            sizes={resolvedSrcSet ? sizes : undefined}
            width={variant.width ?? 900}
            height={variant.height ?? 804}
            alt={alt}
            loading={priority || !lazy ? 'eager' : 'lazy'}
            decoding={priority ? 'sync' : 'async'}
            fetchPriority={priority ? 'high' : undefined}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`relative z-[1] h-full w-full object-cover object-center transition-opacity duration-300 ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>
    );
  }

  const showBack = side === 'back' && variant.hasBackMockup;
  const frontTransform = getSliceTransform(variant.sheetLayout, 'front');
  const backTransform = getSliceTransform(variant.sheetLayout, 'back');
  const imgWidth = variant.width ?? 900;
  const imgHeight = variant.height ?? 1613;

  return (
    <div
      ref={containerRef}
      className={`relative aspect-[1.12/1] w-full overflow-hidden ${
        !loaded ? 'image-skeleton' : ''
      } ${className}`}
      style={loaded ? { backgroundColor: variant.frameBg } : undefined}
    >
      {shouldLoad && (
        <>
          {/* Back view layer (default visible side) */}
          {variant.hasBackMockup && (
            <div
              aria-hidden={!showBack}
              className={`absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] ${
                showBack ? 'scale-100 opacity-100' : 'scale-[1.02] opacity-0'
              }`}
            >
              <img
                src={variant.image}
                srcSet={resolvedSrcSet}
                sizes={resolvedSrcSet ? sizes : undefined}
                width={imgWidth}
                height={imgHeight}
                alt={`${alt} — Back view`}
                loading={priority || !lazy ? 'eager' : 'lazy'}
                decoding={priority ? 'sync' : 'async'}
                fetchPriority={priority ? 'high' : undefined}
                referrerPolicy="no-referrer"
                onLoad={() => setLoaded(true)}
                onError={() => setFailed(true)}
                style={{ transform: backTransform }}
                className={`absolute left-0 top-0 h-auto w-full max-w-none select-none transition-opacity duration-300 ${
                  loaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </div>
          )}

          {/* Front view layer (mounted immediately if default, otherwise lazily on first flip/hover) */}
          {(!variant.hasBackMockup || hasFlipped || !showBack) && (
            <div
              aria-hidden={showBack}
              className={`absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] ${
                showBack ? 'scale-[0.985] opacity-0' : 'scale-100 opacity-100'
              }`}
            >
              <img
                src={variant.image}
                srcSet={resolvedSrcSet}
                sizes={resolvedSrcSet ? sizes : undefined}
                width={imgWidth}
                height={imgHeight}
                alt={`${alt} — Front view`}
                loading={priority || !lazy ? 'eager' : 'lazy'}
                decoding={priority ? 'sync' : 'async'}
                fetchPriority={priority && !variant.hasBackMockup ? 'high' : undefined}
                referrerPolicy="no-referrer"
                onLoad={() => setLoaded(true)}
                onError={() => setFailed(true)}
                style={{ transform: frontTransform }}
                className={`absolute left-0 top-0 h-auto w-full max-w-none select-none transition-opacity duration-300 ${
                  loaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
