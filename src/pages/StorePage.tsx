import { CartSection } from '@/components/CartSection';
import { CatalogToolbar } from '@/components/CatalogToolbar';
import { CategoryChips } from '@/components/CategoryChips';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { InfoSection } from '@/components/InfoSection';
import { ProductGrid } from '@/components/ProductGrid';
import { TopBar } from '@/components/TopBar';
import { CATEGORIES, CATEGORY_BY_ID } from '@/data/categories';
import { PRODUCTS } from '@/data/products';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';

const TOTAL_OFFERS = PRODUCTS.filter((product) => product.discount > 0).length;

export default function StorePage() {
  const catalog = useCatalog(PRODUCTS);
  const cart = useCart(PRODUCTS);

  const heading =
    catalog.category === 'all' ? 'Todos los productos' : CATEGORY_BY_ID[catalog.category].label;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <Header
        query={catalog.query}
        onQueryChange={catalog.setQuery}
        totalUnits={cart.totalUnits}
        total={cart.total}
      />
      <Hero
        totalProducts={PRODUCTS.length}
        totalOffers={TOTAL_OFFERS}
        totalCategories={CATEGORIES.length}
      />

      <main id="catalogo" className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-6 py-10">
        <CategoryChips selected={catalog.category} counts={catalog.counts} onSelect={catalog.setCategory} />
        <CatalogToolbar
          heading={heading}
          resultCount={catalog.items.length}
          sort={catalog.sort}
          onSortChange={catalog.setSort}
        />
        <ProductGrid products={catalog.items} onAdd={cart.add} />
      </main>

      <CartSection
        lines={cart.lines}
        totalUnits={cart.totalUnits}
        total={cart.total}
        onQuantityChange={cart.setQuantity}
        onRemove={cart.remove}
        onOrderSent={cart.clear}
      />
      <InfoSection />
      <Footer />
    </div>
  );
}
