import { ArrowUpRight, Lock } from 'lucide-react';
import {
  BRAND_CONFIG,
  buildGeneralWhatsAppUrl,
  formatPrice,
} from '../data/catalog';
import { BrandMark } from './BrandMark';

interface FooterProps {
  onOpenStockStudio: () => void;
}

export function Footer({ onOpenStockStudio }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer id="contact" className="bg-brand-bg hairline-t py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6 md:px-10 lg:px-12">
        <div className="grid grid-cols-1 gap-12 pb-14 hairline-b md:grid-cols-12 md:gap-8">
          <div className="md:col-span-4">
            <a href="#top" aria-label="Back to top" className="inline-flex">
              <BrandMark size="lg" tone="adaptive" />
            </a>
            <p className="mt-5 max-w-xs text-[14px] leading-[1.7] text-brand-secondary">
              {BRAND_CONFIG.tagline}
            </p>
            <p className="mt-3 text-[12px] text-brand-secondary">
              {BRAND_CONFIG.location} · {BRAND_CONFIG.promo.label}:{' '}
              <span className="tabular-nums font-medium text-brand-primary">
                {formatPrice(BRAND_CONFIG.promo.promoPrice)}
              </span>{' '}
              until {BRAND_CONFIG.promo.endLabel}
            </p>
            <p className="mt-1.5 text-[12px] text-brand-secondary">
              Delivery days:{' '}
              <span className="font-medium text-brand-primary">
                {BRAND_CONFIG.deliveryDays}
              </span>
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[12px] font-medium tracking-[0.08em] uppercase text-brand-secondary">
              Explore
            </h3>
            <ul className="mt-4 flex flex-col gap-3 text-[14px] text-brand-primary">
              <li>
                <a href="#drop" className="transition-opacity duration-200 hover:opacity-65">
                  Featured Drop
                </a>
              </li>
              <li>
                <a href="#lookbook" className="transition-opacity duration-200 hover:opacity-65">
                  Lookbook
                </a>
              </li>
              <li>
                <a href="#collection" className="transition-opacity duration-200 hover:opacity-65">
                  Collection
                </a>
              </li>
              <li>
                <a href="#story" className="transition-opacity duration-200 hover:opacity-65">
                  Brand Story
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[12px] font-medium tracking-[0.08em] uppercase text-brand-secondary">
              Mobile Money Payment
            </h3>
            <p className="mt-4 tabular-nums text-[14px] font-medium text-brand-primary">
              {BRAND_CONFIG.payment.accountNumber}
            </p>
            <p className="mt-0.5 text-[13px] text-brand-primary">
              {BRAND_CONFIG.payment.accountName}
            </p>
            <p className="mt-2 max-w-[240px] text-[12px] leading-relaxed text-brand-secondary">
              {BRAND_CONFIG.payment.instruction}
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[12px] font-medium tracking-[0.08em] uppercase text-brand-secondary">
              Call or WhatsApp
            </h3>
            <ul className="mt-4 flex flex-col gap-3 text-[14px] text-brand-primary">
              <li>
                <a
                  href={buildGeneralWhatsAppUrl('primary')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 tabular-nums transition-opacity duration-200 hover:opacity-65"
                >
                  <span>{BRAND_CONFIG.phoneDisplayPrimary}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={buildGeneralWhatsAppUrl('secondary')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 tabular-nums transition-opacity duration-200 hover:opacity-65"
                >
                  <span>{BRAND_CONFIG.phoneDisplaySecondary}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${BRAND_CONFIG.email}`}
                  className="break-all transition-opacity duration-200 hover:opacity-65"
                >
                  {BRAND_CONFIG.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 text-[12px] text-brand-secondary sm:flex-row sm:items-center">
          <p className="tabular-nums">
            © {year} {BRAND_CONFIG.name}. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-5">
            <span>Privacy: details used only to fulfil your order.</span>
            <button
              type="button"
              onClick={onOpenStockStudio}
              className="inline-flex items-center gap-1.5 text-brand-secondary transition-colors hover:text-brand-primary"
            >
              <Lock className="h-3 w-3 stroke-[1.5]" aria-hidden="true" />
              <span>Manage Stock</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
