import { useEffect } from 'react';
import { Ruler, X } from 'lucide-react';
import {
  BRAND_CONFIG,
  SIZE_GUIDE_NOTE,
  SIZE_GUIDE_ROWS,
} from '../data/catalog';

interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function SizeGuideModal({ open, onClose }: SizeGuideModalProps) {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-modal-reveal relative w-full max-w-lg bg-brand-bg p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 hairline-b pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] uppercase text-brand-secondary">
              <Ruler className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
              <span>{BRAND_CONFIG.name}</span>
            </p>
            <h2
              id="size-guide-title"
              className="mt-1.5 font-display text-2xl font-normal text-brand-primary md:text-3xl"
            >
              Size Guide
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="inline-flex h-10 w-10 items-center justify-center text-brand-primary transition-opacity duration-200 hover:opacity-65"
          >
            <X className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-[13px] leading-[1.6] text-brand-secondary">
          Measurements are listed in inches. Our tees are cut in a relaxed unisex silhouette; size up once for a looser streetwear drape.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <caption className="sr-only">
              T-shirt chest and length measurements in inches (placeholder values)
            </caption>
            <thead>
              <tr className="hairline-b text-[11px] font-medium tracking-[0.1em] uppercase text-brand-secondary">
                <th scope="col" className="py-3 pr-4">
                  Size
                </th>
                <th scope="col" className="py-3 px-4">
                  Chest (in)
                </th>
                <th scope="col" className="py-3 pl-4 text-right">
                  Length (in)
                </th>
              </tr>
            </thead>
            <tbody>
              {SIZE_GUIDE_ROWS.map((row) => (
                <tr key={row.size} className="hairline-b">
                  <th
                    scope="row"
                    className="py-3 pr-4 font-medium text-brand-primary"
                  >
                    {row.size}
                  </th>
                  <td className="tabular-nums py-3 px-4 text-brand-secondary">
                    {row.chest}
                  </td>
                  <td className="tabular-nums py-3 pl-4 text-right text-brand-secondary">
                    {row.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-5 bg-brand-surface px-4 py-3 text-[12px] leading-[1.55] text-brand-secondary hairline-all">
          <span className="font-medium text-brand-primary">Note: </span>
          {SIZE_GUIDE_NOTE}
        </p>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center bg-brand-btn px-6 text-[12px] font-medium tracking-[0.06em] text-brand-btn-text transition-opacity duration-200 hover:opacity-85"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
