import { TipVideo } from '@/components/TipVideo';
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
}

export function TipCard({ tip, product, onAdd }: TipCardProps) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white dark:bg-slate-900">
      {tip.videoUrl && (
        <div className="p-3 pb-0">
          <TipVideo url={tip.videoUrl} title={tip.title} poster={tip.poster} />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <span
          className={`self-start rounded-full px-3 py-1 text-xs font-semibold ${CATEGORY_COLOR_STYLES[tip.color]}`}
        >
          {tip.topic}
        </span>
        <h3 className="font-display text-lg font-bold leading-snug text-ink">{tip.title}</h3>
        <p className="text-sm leading-relaxed text-muted">{tip.summary}</p>

        <details className="group rounded-xl bg-surface">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold text-brand-dark dark:text-teal-200">
            Ver los pasos
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="transition-transform group-open:rotate-180"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>
          <ol className="flex flex-col gap-2 px-4 pb-4 text-sm leading-relaxed text-strong">
            {tip.steps.map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </details>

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
              className="inline-flex min-h-11 flex-none items-center justify-center rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
            >
              Agregar
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
