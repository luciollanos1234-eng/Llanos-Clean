import type { Tip } from '@/data/tips';
import { CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import { formatMoney } from '@/lib/format';
import { finalPrice } from '@/lib/pricing';
import type { Product } from '@/types';
import { Link } from 'react-router-dom';

interface TipCardProps {
  tip: Tip;
  product?: Product;
  onAdd: (productId: string) => void;
  onWatch: (tip: Tip) => void;
}

export function TipCard({ tip, product, onAdd, onWatch }: TipCardProps) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900">
      <div className="flex aspect-[16/7] min-h-32 items-center justify-center bg-gradient-to-br from-[#0e2a2b] to-[#176d68] sm:aspect-video">
        <button
          type="button"
          onClick={() => onWatch(tip)}
          aria-label={`Ver video: ${tip.title}`}
          className="inline-flex min-h-12 items-center gap-3 rounded-full bg-white/15 px-5 text-sm font-bold text-white ring-1 ring-white/30 backdrop-blur transition-colors hover:bg-white/25"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
          Ver video
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <span
          className={`self-start rounded-full px-3 py-1 text-xs font-semibold ${CATEGORY_COLOR_STYLES[tip.color]}`}
        >
          {tip.topic}
        </span>
        <h3 className="font-display text-lg font-bold leading-snug text-ink sm:text-xl">{tip.title}</h3>
        <p className="text-sm leading-relaxed text-muted">{tip.summary}</p>

        {product && (
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3">
            <Link to={`/producto/${product.id}`} className="min-w-0 text-sm text-strong hover:underline">
              <span className="block text-xs text-muted">Producto del tip</span>
              <span className="block truncate font-semibold text-ink">{product.name}</span>
              <span className="block text-xs text-muted">
                {product.size} · {formatMoney(finalPrice(product))}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => onAdd(product.id)}
              aria-label={`Agregar ${product.name} al pedido`}
              className="inline-flex min-h-11 flex-none items-center justify-center rounded-lg bg-brand px-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark sm:px-4"
            >
              Agregar
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
