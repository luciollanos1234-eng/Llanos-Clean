import { formatMoney } from '@/lib/format';
import { Link } from 'react-router-dom';

interface FloatingCartProps {
  totalUnits: number;
  total: number;
}

/** Barra fija con el carrito: en el celular el botón del encabezado queda lejos al recorrer el catálogo. */
export function FloatingCart({ totalUnits, total }: FloatingCartProps) {
  if (totalUnits <= 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Link
        to="/carrito"
        aria-label={`Ver carrito: ${totalUnits} ${totalUnits === 1 ? 'unidad' : 'unidades'}, total ${formatMoney(total)}`}
        className="pointer-events-auto flex min-h-14 w-full max-w-[28rem] items-center justify-between gap-4 rounded-full bg-brand px-6 py-3 text-white shadow-lg transition-colors hover:bg-brand-dark"
      >
        <span className="flex items-center gap-3">
          <svg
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
          <span className="text-sm font-bold">
            Ver pedido · {totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'}
          </span>
        </span>
        <span className="text-base font-bold">{formatMoney(total)}</span>
      </Link>
    </div>
  );
}
