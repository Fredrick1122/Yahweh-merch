import { useEffect, useState } from 'react';
import { Menu, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface NavbarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  cartCount: number;
  onOpenCart: () => void;
}

const NAV_LINKS = [
  { label: 'Drop', href: '#drop' },
  { label: 'Lookbook', href: '#lookbook' },
  { label: 'Collection', href: '#collection' },
  { label: 'Story', href: '#story' },
  { label: 'Contact', href: '#contact' },
];

export function Navbar({
  theme,
  onToggleTheme,
  cartCount,
  onOpenCart,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      const y = window.scrollY;
      setScrolled(y > 32);
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0);
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled || menuOpen
          ? 'bg-brand-bg/92 backdrop-blur-md hairline-b'
          : 'bg-brand-bg/70 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-6 md:px-10 lg:px-12">
        <a
          href="#top"
          aria-label="YAHWEH MERCH home"
          className="flex shrink-0 items-center whitespace-nowrap transition-opacity duration-200 hover:opacity-75"
          onClick={() => setMenuOpen(false)}
        >
          <BrandMark size="md" tone="adaptive" />
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="group relative shrink-0 whitespace-nowrap py-1 text-[13px] font-medium tracking-[0.04em] text-brand-secondary transition-colors duration-200 hover:text-brand-primary"
            >
              {link.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-brand-primary transition-transform duration-300 group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-brand-primary transition-opacity duration-200 hover:opacity-70"
          >
            {theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open order bag (${cartCount} items)`}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap bg-brand-btn px-4 text-[12px] font-medium tracking-[0.05em] text-brand-btn-text transition-opacity duration-200 hover:opacity-85"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center text-brand-primary lg:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Scroll progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left bg-brand-primary/80 transition-opacity duration-300"
        style={{
          transform: `scaleX(${progress})`,
          opacity: scrolled ? 1 : 0,
        }}
      />

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="bg-brand-bg hairline-t px-6 pb-8 pt-4 lg:hidden"
        >
          <div className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="hairline-b py-4 font-display text-2xl font-normal tracking-tight text-brand-primary"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#collection"
              onClick={() => setMenuOpen(false)}
              className="mt-6 inline-flex h-12 items-center justify-center bg-brand-btn px-6 text-[13px] font-medium tracking-[0.06em] text-brand-btn-text"
            >
              Shop the Collection
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
