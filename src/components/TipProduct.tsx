import { Link } from 'react-router-dom';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import { showAddedToCart } from '@/lib/cartToast';
import { formatMoney } from '@/lib/format';
import { finalPrice } from '@/lib/pricing';
import type { Product } from '@/types';

interface TipProductProps {
  product: Product;
  onAdd: (productId: string) => void;
}

/** Producto recomendado en un tip, con acceso al detalle y al pedido. */
export function TipProduct({ product, onAdd }: TipProductProps) {
  const soldOut = useStoreSettings().outOfStock.has(product.id);
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <Link to={`/producto/${encodeURIComponent(product.id)}`} className="min-w-0 text-sm hover:underline">
        <span className="block text-xs text-muted">Producto recomendado</span>
        <span className="block truncate font-semibold text-ink">{product.name}</span>
        <span className="block text-xs text-muted">
          {product.size} · {formatMoney(finalPrice(product))}
        </span>
      </Link>
      <button
        type="button"
        disabled={soldOut}
        onClick={() => {
          onAdd(product.id);
          showAddedToCart(product.name);
        }}
        aria-label={soldOut ? `${product.name}: sin stock` : `Agregar ${product.name} al pedido`}
        className="min-h-11 flex-none rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-wa-off"
      >
        {soldOut ? 'Sin stock' : 'Agregar'}
      </button>
    </div>
  );
}
