import { useRef } from 'react';
import { BRAND_CONFIG } from '../data/catalog';
import { useInView, useScrollParallax } from '../hooks/useMotion';

export function BrandStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const visible = useInView(copyRef, { threshold: 0.14 });
  const parallaxY = useScrollParallax(sectionRef, -18);

  return (
    <section
      id="story"
      ref={sectionRef}
      className="bg-brand-surface hairline-t py-24 md:py-32"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-12 px-6 md:px-10 lg:grid-cols-12 lg:gap-16 lg:px-12">
        {/* Uploaded 3D gold YHWH emblem & brand film visual plate */}
        <div className="relative flex min-h-[340px] flex-col items-center justify-center overflow-hidden bg-black px-8 py-14 lg:col-span-7 lg:min-h-[460px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 45%, rgba(0,0,0,0) 78%)',
            }}
          />

          <div
            style={{ transform: `translate3d(0, ${parallaxY}px, 0)` }}
            className="relative z-10 flex w-full max-w-md flex-col items-center will-change-transform"
          >
            <img
              src={BRAND_CONFIG.goldLogoUrl}
              srcSet={BRAND_CONFIG.goldLogoSrcSet}
              sizes="(max-width: 1024px) 84vw, 448px"
              width={900}
              height={454}
              alt={`${BRAND_CONFIG.name} 3D emblem`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="animate-float-slow h-auto w-full object-contain drop-shadow-[0_24px_48px_rgba(0,0,0,0.65)]"
            />
            <p className="mt-8 text-center text-[11px] font-medium tracking-[0.22em] uppercase text-white/60">
              {BRAND_CONFIG.name} · {BRAND_CONFIG.location}
            </p>
          </div>
        </div>

        {/* Short editorial brand story beside the emblem */}
        <div
          ref={copyRef}
          className={`reveal-fade flex flex-col justify-center lg:col-span-5 ${
            visible ? 'is-visible' : ''
          }`}
        >
          <p className="text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary">
            {BRAND_CONFIG.story.eyebrow}
          </p>

          <h2 className="mt-4 font-display text-[clamp(2rem,3.4vw,3rem)] font-normal leading-[1.1] tracking-[-0.02em] text-brand-primary">
            {BRAND_CONFIG.story.title}
          </h2>

          <div className="mt-6 flex flex-col gap-5 text-[15px] leading-[1.75] text-brand-secondary">
            {BRAND_CONFIG.story.paragraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          <dl className="mt-10 grid grid-cols-3 gap-5 hairline-t pt-7">
            {BRAND_CONFIG.story.specs.map((spec) => (
              <div key={spec.value}>
                <dt className="tabular-nums font-display text-[19px] font-normal text-brand-primary md:text-[22px]">
                  {spec.value}
                </dt>
                <dd className="mt-1 text-[12px] leading-snug text-brand-secondary">
                  {spec.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
