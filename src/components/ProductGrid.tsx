import type { Category, Product } from '@/types';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: Product[];
  categories: Category[];
  onAdd: (productId: string) => boolean;
}

export function ProductGrid({ products, categories, onAdd }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-field bg-white px-6 py-12 text-center text-strong dark:bg-slate-900">
        <p className="mb-1 text-lg font-semibold">No encontramos productos con esa búsqueda</p>
        <p className="text-sm">Probá con otro nombre, código o categoría.</p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4 md:grid lg:gap-5">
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
                className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:gap-4 sm:px-6"
                aria-label={`Productos de ${category.label}`}
              >
                {categoryProducts.map((product) => (
                  <div key={product.id} className="w-[84vw] max-w-[320px] shrink-0 snap-start">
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
