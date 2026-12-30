import { formatMoney } from '@/lib/format';
import type { CartLine } from '@/types';
import { CartLineRow } from './CartLineRow';
import { CheckoutForm } from './CheckoutForm';
import { FreeShippingNote } from './FreeShippingNote';

interface CartSectionProps {
  lines: CartLine[];
  totalUnits: number;
  total: number;
  onQuantityChange: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  onOrderSent: () => void;
}

export function CartSection({ lines, totalUnits, total, onQuantityChange, onRemove, onOrderSent }: CartSectionProps) {
  return (
    <section id="carrito" className="mx-auto w-full max-w-[1280px] px-4 pb-12 pt-2 sm:px-6">
      <div className="flex flex-wrap gap-8 rounded-2xl border border-line bg-white p-4 dark:bg-slate-900 sm:p-6">
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-4">
          <h2 className="font-display text-[26px] font-semibold">Tu pedido</h2>

          {lines.length === 0 && (
            <p className="rounded-[10px] bg-surface p-5 text-[15px] text-muted">
              Todavía no agregaste productos. Elegí del catálogo con el botón &quot;Agregar al pedido&quot;.
            </p>
          )}

          {lines.map((line) => (
            <CartLineRow
              key={line.product.id}
              line={line}
              onQuantityChange={onQuantityChange}
              onRemove={onRemove}
            />
          ))}

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[15px] text-strong">
              {totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'} · Elegí envío o retiro al finalizar
            </span>
            <span className="font-display text-[28px] font-bold">Total: {formatMoney(total)}</span>
          </div>
          {lines.length > 0 && (
            <FreeShippingNote total={total} className="text-sm font-semibold text-brand-dark dark:text-teal-200" />
          )}
        </div>

        <CheckoutForm lines={lines} totalUnits={totalUnits} total={total} onOrderSent={onOrderSent} />
      </div>
    </section>
  );
}
