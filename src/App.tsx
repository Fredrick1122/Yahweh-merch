import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { PromoStrip } from './components/PromoStrip';
import { TeeCarousel } from './components/TeeCarousel';
import { FeaturedDrop } from './components/FeaturedDrop';
import { StudioLookbook } from './components/StudioLookbook';
import { CollectionGrid } from './components/CollectionGrid';
import { PromoVideoSection } from './components/PromoVideoSection';
import { BrandStory } from './components/BrandStory';
import { Footer } from './components/Footer';
import { ProductModal } from './components/ProductModal';
import { SizeGuideModal } from './components/SizeGuideModal';
import { CartDrawer, type CartItem } from './components/CartDrawer';
import { StockStudioModal } from './components/StockStudioModal';
import { LoadingScreen } from './components/LoadingScreen';
import {
  PRODUCTS,
  normalizeClientProduct,
  type Product,
  type ShirtSize,
} from './data/catalog';
import { trackProductView, trackStoreVisit } from './utils/analytics';

const THEME_KEY = 'yahweh_merch_theme';

export default function App() {
  const [introDone, setIntroDone] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [customProducts, setCustomProducts] = useState<Product[]>([]);
  const [selection, setSelection] = useState<{
    productId: string;
    variantIndex: number;
  } | null>(null);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      // Only UI theme preference stored in localStorage — zero sensitive data
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const fetchCustomCatalog = useCallback(async (): Promise<Product[]> => {
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      if (!res.ok) return [];
      const data = (await res.json()) as { customProducts?: Product[] };
      if (Array.isArray(data.customProducts)) {
        const normalized = data.customProducts.map(normalizeClientProduct);
        setCustomProducts(normalized);
        return normalized;
      }
      return [];
    } catch {
      // Keep base catalog available if offline
      return [];
    }
  }, []);

  useEffect(() => {
    fetchCustomCatalog();
    trackStoreVisit();
  }, [fetchCustomCatalog]);

  const allProducts = useMemo(
    () => [...customProducts, ...PRODUCTS],
    [customProducts]
  );

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
  }, []);

  const handleSelectProduct = useCallback(
    (productId: string, variantIndex = 0) => {
      setSelection({ productId, variantIndex });
      const matched = allProducts.find((item) => item.id === productId);
      if (matched) trackProductView(matched);
    },
    [allProducts]
  );

  const handleAddToCart = useCallback(
    (product: Product, color: string, size: ShirtSize, qty: number) => {
      const safeQty = Math.min(500, Math.max(1, qty));
      const key = `${product.id}::${color}::${size}`;
      setCartItems((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          return prev.map((item) =>
            item.key === key
              ? { ...item, quantity: Math.min(500, item.quantity + safeQty) }
              : item
          );
        }
        return [...prev, { key, product, color, size, quantity: safeQty }];
      });
      setCartOpen(true);
    },
    []
  );

  const handleUpdateQty = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCartItems((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.min(500, quantity) }
          : item
      )
    );
  }, []);

  const handleRemoveItem = useCallback((key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const selectedProduct = selection
    ? allProducts.find((item) => item.id === selection.productId) ?? null
    : null;

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-brand-bg text-brand-primary transition-colors duration-250">
      <div aria-hidden="true" className="paper-grain-overlay" />
      <LoadingScreen onComplete={handleIntroComplete} />

      <Navbar
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main>
        <Hero onSelectProduct={handleSelectProduct} ready={introDone} />
        <PromoStrip />
        <TeeCarousel
          products={allProducts}
          onSelectProduct={handleSelectProduct}
        />
        <FeaturedDrop
          onSelectProduct={handleSelectProduct}
          onOpenSizeGuide={() => setSizeGuideOpen(true)}
        />
        <StudioLookbook onSelectProduct={handleSelectProduct} />
        <CollectionGrid
          products={allProducts}
          onSelectProduct={handleSelectProduct}
          onAddToCart={handleAddToCart}
          onOpenSizeGuide={() => setSizeGuideOpen(true)}
        />
        <PromoVideoSection />
        <BrandStory />
      </main>

      <Footer onOpenStockStudio={() => setStockOpen(true)} />

      <ProductModal
        products={allProducts}
        product={selectedProduct}
        initialVariantIndex={selection?.variantIndex ?? 0}
        onClose={() => setSelection(null)}
        onNavigate={handleSelectProduct}
        onAddToCart={handleAddToCart}
        onOpenSizeGuide={() => setSizeGuideOpen(true)}
      />

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
      />

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCartItems([])}
      />

      <StockStudioModal
        open={stockOpen}
        customProducts={customProducts}
        onClose={() => setStockOpen(false)}
        onCatalogChanged={fetchCustomCatalog}
      />
    </div>
  );
}
