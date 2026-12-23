import { useRef, useState } from 'react';
import { ArrowUpRight, Download, Play } from 'lucide-react';
import { BRAND_CONFIG, buildGeneralWhatsAppUrl } from '../data/catalog';
import { useInView } from '../hooks/useMotion';

const ORDER_STEPS = [
  { num: '01', title: 'Browse & Flip', detail: 'Explore 22 designs & toggle front/back' },
  { num: '02', title: 'See It Worn', detail: 'Tap any lookbook model to match the tee' },
  { num: '03', title: 'Color & Size', detail: 'Pick colorways, sizes M–4XL & qty' },
  { num: '04', title: 'Mobile Money', detail: 'Send to +233 597 365 182 with your name' },
  { num: '05', title: 'WhatsApp Checkout', detail: 'One tap sends your pre-filled order' },
];

export function PromoVideoSection() {
  const headerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const visible = useInView(headerRef, { threshold: 0.1 });
  const [started, setStarted] = useState(false);

  const handlePlay = () => {
    setStarted(true);
    window.setTimeout(() => {
      videoRef.current?.play().catch(() => {
        // Native controls remain available if autoplay is blocked
      });
    }, 30);
  };

  return (
    <section
      id="how-it-works"
      aria-label="How YAHWEH MERCH works promo video"
      className="surface-paper bg-brand-bg hairline-t py-24 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-6 md:px-10 lg:px-12">
        <div
          ref={headerRef}
          className={`reveal-fade mb-12 flex flex-col justify-between gap-6 hairline-b pb-8 md:flex-row md:items-end ${
            visible ? 'is-visible' : ''
          }`}
        >
          <div>
            <p className="text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary">
              How It Works · 34s Guide
            </p>
            <h2 className="mt-3 font-display text-[clamp(2.1rem,3.8vw,3.25rem)] font-normal leading-[1.08] tracking-[-0.02em] text-brand-primary">
              Order in under a minute.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/assets/optimized/yahweh-promo.mp4"
              download="YAHWEH-MERCH-How-It-Works.mp4"
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap bg-brand-btn px-5 text-[12px] font-medium tracking-[0.05em] text-brand-btn-text transition-opacity hover:opacity-85"
            >
              <Download className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>Download Promo (MP4)</span>
            </a>

            <a
              href={buildGeneralWhatsAppUrl('primary')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap hairline-all bg-brand-surface px-5 text-[12px] font-medium text-brand-primary transition-colors hover:border-brand-primary"
            >
              <span>Order on WhatsApp</span>
              <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Lightweight 1.9 MB promo video player (0 bytes fetched until Play is tapped) */}
          <div className="lg:col-span-8">
            <div className="relative aspect-video w-full overflow-hidden bg-black hairline-all">
              <video
                ref={videoRef}
                src="/assets/optimized/yahweh-promo.mp4"
                poster="/assets/optimized/promo-poster.webp"
                controls={started}
                playsInline
                preload="none"
                onPlay={() => setStarted(true)}
                className="h-full w-full object-contain"
              >
                Your browser does not support embedded video. Download the promo MP4 above.
              </video>

              {!started && (
                <button
                  type="button"
                  onClick={handlePlay}
                  aria-label="Play YAHWEH MERCH how it works promo video"
                  className="group absolute inset-0 flex flex-col items-center justify-center bg-black/25 transition-colors duration-200 hover:bg-black/35 focus-visible:outline-white"
                >
                  <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-brand-btn text-brand-btn-text shadow-lg transition-transform duration-300 group-hover:scale-105">
                    <Play className="ml-0.5 h-6 w-6 fill-current stroke-none" aria-hidden="true" />
                  </span>
                  <span className="mt-4 bg-black/75 px-3.5 py-1.5 text-[11px] font-medium tracking-[0.12em] uppercase text-white backdrop-blur-sm">
                    Watch Promo · 34s · 1.9 MB
                  </span>
                </button>
              )}
            </div>
            <p className="mt-3 text-[12px] text-brand-secondary">
              Ready to share on WhatsApp Status, Instagram, or TikTok. Stream starts only when you press play.
            </p>
          </div>

          {/* 5 quick steps synced with the video chapters */}
          <ol className="flex flex-col justify-between gap-4 lg:col-span-4">
            {ORDER_STEPS.map((step) => (
              <li
                key={step.num}
                className="flex items-start gap-4 hairline-b pb-4 last:border-b-0 last:pb-0"
              >
                <span className="tabular-nums pt-0.5 text-[12px] font-medium tracking-[0.1em] text-brand-secondary">
                  {step.num}
                </span>
                <div>
                  <h3 className="font-display text-[19px] font-normal leading-snug text-brand-primary">
                    {step.title}
                  </h3>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-brand-secondary">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}

            <li className="pt-2 text-[12px] leading-relaxed text-brand-secondary">
              MoMo: <strong className="font-medium text-brand-primary tabular-nums">{BRAND_CONFIG.payment.accountNumber}</strong> ({BRAND_CONFIG.payment.accountName})
              <br />
              Delivery days: <strong className="font-medium text-brand-primary">{BRAND_CONFIG.deliveryDays}</strong>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
