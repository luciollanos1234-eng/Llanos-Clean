import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import { loadLastOrder } from '@/lib/customerStorage';
import type { CartItem, Product } from '@/types';

interface RepeatOrderProps {
  products: Product[];
  onRepeat: (items: CartItem[]) => void;
  /** En la tienda, después de repetir se ofrece ir al carrito. */
  linkToCart?: boolean;
}

/** Vuelve a cargar el último pedido hecho desde este dispositivo, con los precios de hoy. */
export function RepeatOrder({ products, onRepeat, linkToCart = false }: RepeatOrderProps) {
  const { isSoldOut } = useStoreSettings();
  const [lastOrder] = useState(loadLastOrder);
  const [done, setDone] = useState(false);

  const productById = new Map(products.map((product) => [product.id, product]));
  const available = lastOrder.filter((item) => productById.has(item.productId) && !isSoldOut(item.productId));
  if (available.length === 0) return null;
  const missing = lastOrder.length - available.length;

  return (
    <section aria-label="Repetir el último pedido" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 dark:bg-slate-900">
      <div className="min-w-0 flex-[1_1_220px]">
        <p className="font-semibold">{done ? 'Tu último pedido ya está en el carrito' : '¿Repetimos tu último pedido?'}</p>
        <p className="text-sm text-muted">
          {available.map((item) => `${item.quantity} × ${productById.get(item.productId)?.name}`).join(', ')}
          {missing > 0 && ` · ${missing} ${missing === 1 ? 'producto ya no está disponible' : 'productos ya no están disponibles'}`}
        </p>
      </div>
      {done && linkToCart ? (
        <Link to="/carrito" className="inline-flex min-h-11 items-center rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">
          Ver carrito
        </Link>
      ) : (
        !done && (
          <button
            type="button"
            onClick={() => {
              onRepeat(available);
              setDone(true);
            }}
            className="min-h-11 rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            Repetir pedido
          </button>
        )
      )}
    </section>
  );
}
