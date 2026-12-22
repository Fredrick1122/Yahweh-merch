import { useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { BRAND_CONFIG } from '../data/catalog';
import { useInView } from '../hooks/useMotion';

interface StudioLookbookProps {
  onSelectProduct: (productId: string, variantIndex?: number) => void;
}

function LookbookCard({
  item,
  onSelect,
}: {
  item: (typeof BRAND_CONFIG.lookbook)[number];
  onSelect: (productId: string, variantIndex?: number) => void;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(item.productId, item.variantIndex)}
      className="group flex flex-col text-left focus-visible:outline-2"
    >
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden hairline-all ${
          !loaded ? 'image-skeleton' : 'bg-brand-bg'
        }`}
      >
        <img
          src={item.image}
          srcSet={item.srcSet}
          sizes="(max-width: 640px) 92vw, (max-width: 1024px) 47vw, 24vw"
          width={item.width}
          height={item.height}
          alt={item.alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          className={`h-full w-full object-cover object-top transition-all duration-700 ease-out group-hover:scale-[1.045] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      <div className="mt-3.5 flex items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-[19px] font-normal text-brand-primary">
            {item.title}
          </h3>
          <p className="mt-0.5 text-[12px] text-brand-secondary">
            {item.caption}
          </p>
        </div>
        <ArrowUpRight
          className="h-4 w-4 shrink-0 stroke-[1.5] text-brand-secondary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-primary"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}

export function StudioLookbook({ onSelectProduct }: StudioLookbookProps) {
  const headerRef = useRef<HTMLDivElement>(null);
  const visible = useInView(headerRef, { threshold: 0.1 });

  return (
    <section
      id="lookbook"
      aria-label="Studio Lookbook"
      className="surface-paper bg-brand-surface hairline-t py-24 md:py-32"
    >
      <div className="mx-auto max-w-7xl px-6 md:px-10 lg:px-12">
        <div
          ref={headerRef}
          className={`reveal-fade mb-12 flex flex-col justify-between gap-4 hairline-b pb-8 md:flex-row md:items-end ${
            visible ? 'is-visible' : ''
          }`}
        >
          <div>
            <p className="text-[12px] font-medium tracking-[0.12em] uppercase text-brand-secondary">
              Studio Lookbook
            </p>
            <h2 className="mt-3 font-display text-[clamp(2.1rem,3.8vw,3.25rem)] font-normal leading-[1.08] tracking-[-0.02em] text-brand-primary">
              Worn in silhouette.
            </h2>
          </div>

          <p className="max-w-sm text-[14px] leading-[1.65] text-brand-secondary">
            Editorial studio styling previewing how our heavyweight relaxed-fit tees drape across sizes M to 4XL.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
          {BRAND_CONFIG.lookbook.map((item) => (
            <LookbookCard
              key={item.id}
              item={item}
              onSelect={onSelectProduct}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
