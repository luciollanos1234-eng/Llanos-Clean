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
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-4">
          <Link to="/" className="font-display text-[22px] font-bold">
            {STORE.name}
          </Link>
          <Link
            to="/"
            className="rounded-[10px] border border-brand px-4 py-3 text-sm font-semibold text-brand-dark hover:bg-brand-soft"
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
