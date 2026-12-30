import { formatMoney } from '@/lib/format';
import { Link } from 'react-router-dom';
import { FreeShippingNote } from './FreeShippingNote';

interface FloatingCartProps {
  totalUnits: number;
  total: number;
}

/**
 * Flota por encima de la página: no ocupa lugar ni mueve nada al desplazarse.
 * El pie lleva `floatingCart` para que sus datos no queden debajo del botón al llegar al final.
 */
export function FloatingCart({ totalUnits, total }: FloatingCartProps) {
  if (totalUnits <= 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 sm:bottom-4">
      <Link
        to="/carrito"
        aria-label={`Ver carrito: ${totalUnits} ${totalUnits === 1 ? 'unidad' : 'unidades'}, total ${formatMoney(total)}`}
        className="pointer-events-auto flex min-h-14 w-full min-w-0 max-w-[28rem] items-center justify-between gap-3 rounded-full bg-brand px-5 py-2 text-white shadow-lg transition-colors hover:bg-brand-dark"
      >
        <span className="flex min-w-0 items-center gap-3">
          <svg
            className="shrink-0"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 4h2l2.5 11h10l2-8H6" />
            <circle cx="9" cy="19.5" r="1.5" />
            <circle cx="17" cy="19.5" r="1.5" />
          </svg>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-sm font-bold">
              Ver pedido · {totalUnits} <span className="max-[359px]:hidden">{totalUnits === 1 ? 'unidad' : 'unidades'}</span>
            </span>
            <FreeShippingNote total={total} className="text-xs font-medium" />
          </span>
        </span>
        <span className="shrink-0 whitespace-nowrap text-sm font-bold min-[360px]:text-base">{formatMoney(total)}</span>
      </Link>
    </div>
  );
}
