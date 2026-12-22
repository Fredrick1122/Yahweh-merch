import { useEffect, useState } from 'react';
import { BRAND_CONFIG, formatPrice } from '../data/catalog';

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  ended: boolean;
}

function getTimeLeft(): TimeLeft {
  const target = new Date(BRAND_CONFIG.promo.endsAt).getTime();
  const diff = target - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, ended: false };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function PromoStrip() {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => getTimeLeft());

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft(getTimeLeft());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!BRAND_CONFIG.promo.active || timeLeft.ended) return null;

  const marqueeItems = Array.from({ length: 6 }, (_, i) => i);

  return (
    <section
      aria-label="Christmas Promo"
      className="overflow-hidden bg-[#141413] text-white dark:bg-[#1B1B19]"
    >
      {/* Subtle live countdown row */}
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-4 text-center sm:flex-row sm:text-left md:px-10 lg:px-12">
        <div className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 sm:justify-start">
          <span className="text-[12px] font-medium tracking-[0.12em] uppercase text-white">
            {BRAND_CONFIG.promo.label}
          </span>
          <span className="text-white/40" aria-hidden="true">
            ·
          </span>
          <span className="text-[13px] text-white/85">
            All tees now{' '}
            <strong className="tabular-nums font-medium text-white">
              {formatPrice(BRAND_CONFIG.promo.promoPrice)}
            </strong>{' '}
            <span className="tabular-nums text-white/55 line-through">
              {formatPrice(BRAND_CONFIG.promo.regularPrice)}
            </span>
          </span>
          <span className="text-white/40 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-[12px] text-white/70">
            Ends {BRAND_CONFIG.promo.endLabel}
          </span>
        </div>

        <div
          className="flex items-center gap-3 tabular-nums text-[12px] tracking-[0.06em]"
          aria-label={`Promo ends in ${timeLeft.days} days, ${timeLeft.hours} hours, ${timeLeft.minutes} minutes, ${timeLeft.seconds} seconds`}
        >
          <span>
            <strong className="font-medium text-white">{timeLeft.days}</strong>
            <span className="text-white/60">d</span>
          </span>
          <span className="text-white/30" aria-hidden="true">
            :
          </span>
          <span>
            <strong className="font-medium text-white">{pad(timeLeft.hours)}</strong>
            <span className="text-white/60">h</span>
          </span>
          <span className="text-white/30" aria-hidden="true">
            :
          </span>
          <span>
            <strong className="font-medium text-white">{pad(timeLeft.minutes)}</strong>
            <span className="text-white/60">m</span>
          </span>
          <span className="text-white/30" aria-hidden="true">
            :
          </span>
          <span>
            <strong className="font-medium text-white">{pad(timeLeft.seconds)}</strong>
            <span className="text-white/60">s</span>
          </span>
        </div>
      </div>

      {/* Smooth ambient motion marquee */}
      <div className="border-t border-white/10 py-2.5 overflow-hidden">
        <div className="animate-marquee flex w-max items-center gap-10 whitespace-nowrap text-[11px] tracking-[0.18em] uppercase text-white/65">
          {marqueeItems.map((i) => (
            <span key={i} className="inline-flex items-center gap-10">
              <span>{BRAND_CONFIG.name}</span>
              <span aria-hidden="true">·</span>
              <span>Christmas Promo {formatPrice(BRAND_CONFIG.promo.promoPrice)}</span>
              <span aria-hidden="true">·</span>
              <span>Sizes M – 4XL</span>
              <span aria-hidden="true">·</span>
              <span>Ends {BRAND_CONFIG.promo.endLabel}</span>
              <span aria-hidden="true">·</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
