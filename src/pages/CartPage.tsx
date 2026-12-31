import { CartSection } from '@/components/CartSection';
import { Footer } from '@/components/Footer';
import { RepeatOrder } from '@/components/RepeatOrder';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { TopBar } from '@/components/TopBar';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useCart } from '@/hooks/useCart';
import { useProducts } from '@/hooks/useProducts';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';

export default function CartPage() {
  const { store } = useStoreSettings();
  const productsData = useProducts();
  const cart = useCart(productsData.products);
  /** Recién enviado el pedido no se ofrece repetirlo. */
  const [sent, setSent] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <header className="border-b border-line bg-white dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <BrandLogo alt={`${store.name} - ${store.tagline}`} className="h-12 w-auto max-w-full object-contain" srcOverride={store.logoUrl} />
          </Link>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <ThemeToggle compact />
            <Link
              to="/tips"
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-[10px] border border-brand px-2 text-center text-xs font-semibold leading-tight text-brand-dark hover:bg-brand-soft dark:text-teal-200 sm:flex-none sm:px-4 sm:text-sm"
            >
              Tips de uso
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-[10px] border border-brand px-2 py-2 text-center text-xs font-semibold leading-tight text-brand-dark hover:bg-brand-soft dark:text-teal-200 sm:flex-none sm:px-4 sm:text-sm"
            >
              Seguir comprando
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 py-8">
        <h1 className="mx-auto mb-4 max-w-[1280px] px-4 font-display text-3xl font-bold sm:px-6">
          Carrito de compras
        </h1>
        {productsData.error && (
          <p role="alert" className="mx-auto mb-4 max-w-[1280px] px-6 text-sm font-medium text-danger">
            No se pudo actualizar el catálogo: {productsData.error}{' '}
            <button type="button" onClick={() => void productsData.refresh()} className="underline">Reintentar</button>
          </p>
        )}
        {productsData.loading ? (
          <p role="status" className="py-12 text-center text-sm text-muted">Cargando productos…</p>
        ) : (
          <>
          {cart.lines.length === 0 && !sent && (
            <div className="mx-auto mb-4 max-w-[1280px] px-4 sm:px-6">
              <RepeatOrder products={productsData.products} onRepeat={cart.repeat} />
            </div>
          )}
          <CartSection
            lines={cart.lines}
            totalUnits={cart.totalUnits}
            total={cart.total}
            onQuantityChange={cart.setQuantity}
            onRemove={cart.remove}
            onOrderSent={() => {
              setSent(true);
              cart.clear();
            }}
          />
          </>
        )}
      </main>

      <Footer />
      <ScrollToTopButton />
    </div>
  );
}
