import { useEffect, useState } from 'react';
import { CatalogToolbar } from '@/components/CatalogToolbar';
import { CategoryChips } from '@/components/CategoryChips';
import { FloatingCart } from '@/components/FloatingCart';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { InfoSection } from '@/components/InfoSection';
import { ProductGrid } from '@/components/ProductGrid';
import { TopBar } from '@/components/TopBar';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';
import { useProducts } from '@/hooks/useProducts';

export default function StorePage() {
  const productsData = useProducts();
  const products = productsData.products;
  const categories = productsData.categories;
  const catalog = useCatalog(products, categories);
  const cart = useCart(products);
  const totalOffers = products.filter((product) => product.discount > 0).length;
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const updateScrollTopVisibility = () => setShowScrollTop(window.scrollY > 400);
    updateScrollTopVisibility();
    window.addEventListener('scroll', updateScrollTopVisibility, { passive: true });

    return () => window.removeEventListener('scroll', updateScrollTopVisibility);
  }, []);

  const heading =
    catalog.category === 'all'
      ? 'Todos los productos'
      : categories.find((category) => category.id === catalog.category)?.label ?? 'Todos los productos';

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <div className="grid grid-cols-1">
        <Header
          query={catalog.query}
          onQueryChange={catalog.setQuery}
          totalUnits={cart.totalUnits}
          total={cart.total}
        />
        <div className="order-2 sm:order-none">
          <Hero
            totalProducts={products.length}
            totalOffers={totalOffers}
            totalCategories={categories.length}
          />
        </div>
      </div>

      <main id="catalogo" className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-6 py-10">
        {productsData.error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            No se pudo actualizar el catálogo: {productsData.error}{' '}
            <button type="button" onClick={() => void productsData.refresh()} className="font-bold underline">Reintentar</button>
          </div>
        )}
        {productsData.loading ? (
          <p role="status" className="py-12 text-center text-sm font-semibold text-muted">Cargando catálogo…</p>
        ) : products.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted">No hay productos publicados en este momento.</p>
        ) : (
          <>
            <CategoryChips
              selected={catalog.category}
              categories={categories}
              counts={catalog.counts}
              onSelect={catalog.setCategory}
            />
            <div id="resultados-catalogo" className="flex scroll-mt-4 flex-col gap-6">
              <CatalogToolbar
                heading={heading}
                resultCount={catalog.items.length}
                sort={catalog.sort}
                onSortChange={catalog.setSort}
              />
              <ProductGrid products={catalog.items} categories={categories} onAdd={cart.add} />
            </div>
          </>
        )}
      </main>

      <InfoSection />
      <Footer />
      {cart.totalUnits > 0 && <div aria-hidden="true" className="h-20" />}
      <FloatingCart totalUnits={cart.totalUnits} total={cart.total} />
      {showScrollTop && (
        <button
          type="button"
          aria-label="Volver arriba"
          title="Volver arriba"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className={`fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white shadow-lg transition-colors hover:bg-brand-dark ${cart.totalUnits > 0 ? 'bottom-24' : 'bottom-5'}`}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        </button>
      )}
    </div>
  );
}
