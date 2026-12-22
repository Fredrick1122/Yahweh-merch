import { useState } from 'react';
import { Shirt } from 'lucide-react';
import type { ColorVariant } from '../data/catalog';

interface ShirtMockupViewProps {
  variant: ColorVariant;
  side: 'front' | 'back';
  alt: string;
  lazy?: boolean;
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
  className = '',
}: ShirtMockupViewProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !variant.image) {
    return (
      <div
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
        className={`relative aspect-[1.12/1] w-full overflow-hidden ${className}`}
        style={{ backgroundColor: variant.frameBg }}
      >
        <img
          src={variant.image}
          alt={alt}
          loading={lazy ? 'lazy' : 'eager'}
          decoding={lazy ? 'async' : 'sync'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-3"
        />
      </div>
    );
  }

  const showBack = side === 'back' && variant.hasBackMockup;
  const frontTransform = getSliceTransform(variant.sheetLayout, 'front');
  const backTransform = getSliceTransform(variant.sheetLayout, 'back');

  return (
    <div
      className={`relative aspect-[1.12/1] w-full overflow-hidden ${className}`}
      style={{ backgroundColor: variant.frameBg }}
    >
      <div
        aria-hidden={showBack}
        className={`absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] ${
          showBack ? 'scale-[0.985] opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        <img
          src={variant.image}
          alt={`${alt} — Front view`}
          loading={lazy ? 'lazy' : 'eager'}
          decoding={lazy ? 'async' : 'sync'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ transform: frontTransform }}
          className="absolute left-0 top-0 h-auto w-full max-w-none select-none"
        />
      </div>

      {variant.hasBackMockup && (
        <div
          aria-hidden={!showBack}
          className={`absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] ${
            showBack ? 'scale-100 opacity-100' : 'scale-[1.02] opacity-0'
          }`}
        >
          <img
            src={variant.image}
            alt={`${alt} — Back view`}
            loading={lazy ? 'lazy' : 'eager'}
            decoding={lazy ? 'async' : 'sync'}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            style={{ transform: backTransform }}
            className="absolute left-0 top-0 h-auto w-full max-w-none select-none"
          />
        </div>
      )}
    </div>
  );
}
