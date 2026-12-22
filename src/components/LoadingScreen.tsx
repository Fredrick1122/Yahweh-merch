import { useEffect, useRef, useState } from 'react';
import { BRAND_CONFIG } from '../data/catalog';
import { usePrefersReducedMotion } from '../hooks/useMotion';

const SESSION_KEY = 'yahweh_merch_intro_seen_v1';

interface LoadingScreenProps {
  onComplete: () => void;
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const reducedMotion = usePrefersReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<'visible' | 'leaving' | 'done'>(() => {
    if (typeof window === 'undefined') return 'done';
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') {
        return 'done';
      }
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        window.sessionStorage.setItem(SESSION_KEY, '1');
        return 'done';
      }
    } catch {
      // Ignore storage access errors in restricted iframes
    }
    return 'visible';
  });

  useEffect(() => {
    if (phase === 'done') {
      onComplete();
      return;
    }
    if (reducedMotion) {
      setPhase('done');
      onComplete();
      return;
    }

    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }

    const video = videoRef.current;
    if (video) {
      video.playbackRate = 2.4;
      video.play().catch(() => {
        // Fallback smoothly to static logo if autoplay is blocked
      });
    }

    // Begin smooth exit at 1.5s so the entire loading screen finishes under 2s
    const fadeTimer = window.setTimeout(() => {
      setPhase('leaving');
    }, 1450);

    const endTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 1900);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
    };
  }, [phase, reducedMotion, onComplete]);

  if (phase === 'done') return null;

  const dismiss = () => {
    setPhase('leaving');
    window.setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 320);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading ${BRAND_CONFIG.name}`}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black transition-opacity duration-[450ms] ease-out ${
        phase === 'leaving' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative flex w-full max-w-lg flex-col items-center justify-center px-6">
        <div className="relative aspect-video w-full overflow-hidden">
          <video
            ref={videoRef}
            src={BRAND_CONFIG.logoAnimationUrl}
            muted
            playsInline
            autoPlay
            preload="auto"
            aria-hidden="true"
            className="animate-loader-logo h-full w-full object-contain"
          />
          <img
            src={BRAND_CONFIG.logoUrl}
            alt={BRAND_CONFIG.name}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 m-auto h-16 w-auto opacity-0 mix-blend-screen"
          />
        </div>

        <p className="mt-4 text-[11px] font-medium tracking-[0.26em] uppercase text-white/60">
          {BRAND_CONFIG.promo.label} · {BRAND_CONFIG.currencySymbol}
          {BRAND_CONFIG.promo.promoPrice}
        </p>
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="absolute bottom-8 right-8 text-[11px] font-medium tracking-[0.16em] uppercase text-white/55 transition-colors duration-200 hover:text-white focus-visible:outline-white"
      >
        Skip
      </button>
    </div>
  );
}
