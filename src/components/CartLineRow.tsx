import { formatMoney } from '@/lib/format';
import type { CartLine } from '@/types';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';

interface CartLineRowProps {
  line: CartLine;
  onQuantityChange: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}

const stepButton =
  'h-11 w-11 rounded-[10px] border border-field bg-white text-xl text-ink hover:bg-brand-soft dark:bg-slate-900';

export function CartLineRow({ line, onQuantityChange, onRemove }: CartLineRowProps) {
  const { product, quantity, unitPrice, subtotal } = line;
  const { isSoldOut, stockLeft } = useStoreSettings();
  const soldOut = isSoldOut(product.id);
  const left = stockLeft.get(product.id) ?? Infinity;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line pb-4">
      <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{product.name}</span>
        <span className="text-[13px] text-muted">
          Modelo {product.model} · Cód. {product.code} · {product.size}
        </span>
        <span className="text-[13px] text-muted">{formatMoney(unitPrice)} c/u</span>
        {!soldOut && quantity >= left && (
          <span className={`text-[13px] font-semibold ${quantity > left ? 'text-danger' : 'text-muted'}`}>
            {left === 1 ? 'Queda 1 unidad' : `Quedan ${left} unidades`}
            {quantity > left && ': bajá la cantidad para continuar'}
          </span>
        )}
        {soldOut && <span className="text-[13px] font-semibold text-danger">Sin stock: quitalo para continuar</span>}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Quitar una unidad de ${product.name}`}
          onClick={() => onQuantityChange(product.id, quantity - 1)}
          className={stepButton}
        >
          -
        </button>
        <span className="min-w-7 text-center font-semibold" aria-live="polite">
          {quantity}
        </span>
        <button
          type="button"
          aria-label={`Agregar una unidad de ${product.name}`}
          onClick={() => onQuantityChange(product.id, quantity + 1)}
          disabled={soldOut || quantity >= left}
          className={`${stepButton} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          +
        </button>
      </div>

      <span className="min-w-[110px] text-right font-display text-lg font-bold">{formatMoney(subtotal)}</span>

      <button
        type="button"
        onClick={() => onRemove(product.id)}
        className="min-h-11 px-3 text-[13px] font-semibold text-danger underline"
      >
        Quitar
      </button>
    </div>
  );
}
