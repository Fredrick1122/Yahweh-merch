import { useState } from 'react';
import { Shirt } from 'lucide-react';

interface EditorialImageProps {
  src: string;
  alt: string;
  label?: string;
  lazy?: boolean;
  fit?: 'cover' | 'contain';
  frameBg?: string;
  className?: string;
}

export function EditorialImage({
  src,
  alt,
  label,
  lazy = true,
  fit = 'contain',
  frameBg,
  className = '',
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        style={frameBg ? { backgroundColor: frameBg } : undefined}
        className={`flex h-full w-full flex-col items-center justify-center gap-3 bg-brand-primary/5 p-6 text-center text-brand-secondary ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="h-8 w-8 stroke-[1.25] opacity-60" aria-hidden="true" />
        <span className="text-xs tracking-[0.14em] uppercase">{label ?? alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? 'lazy' : 'eager'}
      decoding={lazy ? 'async' : 'sync'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${className}`}
    />
  );
}
