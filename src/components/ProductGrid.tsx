import type { Category, Product } from '@/types';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: Product[];
  categories: Category[];
  onAdd: (productId: string) => void;
}

export function ProductGrid({ products, categories, onAdd }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-field bg-white px-6 py-12 text-center text-strong">
        <p className="mb-1 text-lg font-semibold">No encontramos productos con esa búsqueda</p>
        <p className="text-sm">Probá con otro nombre, código o categoría.</p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5 md:grid">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            category={categories.find((category) => category.id === product.category)!}
            onAdd={onAdd}
          />
        ))}
      </div>

      <div className="space-y-7 md:hidden">
        {categories.map((category) => {
          const categoryProducts = products.filter((product) => product.category === category.id);
          if (categoryProducts.length === 0) return null;

          return (
            <section key={category.id} aria-label={category.label} className="min-w-0">
              <h3 className="mb-3 font-display text-xl font-semibold">{category.label}</h3>
              <div
                className="-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-3"
                aria-label={`Productos de ${category.label}`}
              >
                {categoryProducts.map((product) => (
                  <div key={product.id} className="h-[440px] w-[82vw] max-w-[280px] shrink-0 snap-start">
                    <ProductCard product={product} category={category} onAdd={onAdd} />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
