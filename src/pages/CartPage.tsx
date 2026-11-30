import { CartSection } from '@/components/CartSection';
import { Footer } from '@/components/Footer';
import { TopBar } from '@/components/TopBar';
import { STORE } from '@/config';
import { PRODUCTS } from '@/data/products';
import { useCart } from '@/hooks/useCart';
import { Link } from 'react-router-dom';

export default function CartPage() {
  const cart = useCart(PRODUCTS);

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <svg className="h-10 w-10 shrink-0" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="10" fill="#0f766e" />
              <path d="M20 9c-4 6-8 9.5-8 14a8 8 0 0 0 16 0c0-4.5-4-8-8-14z" fill="#ffffff" />
            </svg>
            <span className="truncate font-display text-lg font-bold sm:text-[22px]">
              {STORE.name}
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[10px] border border-brand px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-soft sm:w-auto"
          >
            Seguir comprando
          </Link>
        </div>
      </header>

      <main className="flex-1 py-8">
        <h1 className="mx-auto mb-4 max-w-[1280px] px-6 font-display text-3xl font-bold">
          Carrito de compras
        </h1>
        <CartSection
          lines={cart.lines}
          totalUnits={cart.totalUnits}
          total={cart.total}
          onQuantityChange={cart.setQuantity}
          onRemove={cart.remove}
          onOrderSent={cart.clear}
        />
      </main>

      <Footer />
    </div>
  );
}
