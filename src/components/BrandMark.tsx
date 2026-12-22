import { BRAND_CONFIG } from '../data/catalog';

interface BrandMarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'adaptive' | 'light-ink';
}

export function BrandMark({
  className = '',
  size = 'md',
  tone = 'adaptive',
}: BrandMarkProps) {
  const heightClass =
    size === 'sm' ? 'h-8' : size === 'lg' ? 'h-14' : 'h-10';

  if (BRAND_CONFIG.logoUrl) {
    return (
      <img
        src={BRAND_CONFIG.logoUrl}
        alt={BRAND_CONFIG.name}
        referrerPolicy="no-referrer"
        className={`${heightClass} w-auto object-contain select-none ${
          tone === 'adaptive' ? 'logo-adaptive' : 'mix-blend-screen'
        } ${className}`}
      />
    );
  }

  return (
    <span
      className={`font-display text-xl font-medium uppercase leading-none tracking-[0.2em] whitespace-nowrap shrink-0 select-none ${
        tone === 'adaptive' ? 'text-brand-primary' : 'text-white'
      } ${className}`}
    >
      {BRAND_CONFIG.name}
    </span>
  );
}
