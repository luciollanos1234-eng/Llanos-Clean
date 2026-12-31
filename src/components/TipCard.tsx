import { CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import type { Product, Tip } from '@/types';
import { TipMedia } from './TipMedia';
import { TipProduct } from './TipProduct';

interface TipCardProps {
  tip: Tip;
  product?: Product;
  onAdd: (productId: string) => boolean;
  onOpen: (tip: Tip) => void;
}

export function TipCard({ tip, product, onAdd, onOpen }: TipCardProps) {
  const steps = `${tip.steps.length} ${tip.steps.length === 1 ? 'paso' : 'pasos'}`;
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900">
      <button type="button" onClick={() => onOpen(tip)} className="flex min-w-0 flex-1 flex-col text-left">
        <TipMedia tip={tip} />
        <span className="flex w-full flex-1 flex-col gap-2 p-4 sm:p-5">
          <span className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className={`rounded-full px-3 py-1 ${CATEGORY_COLOR_STYLES[tip.color]}`}>{tip.topic}</span>
            <span className="text-muted">{tip.videoUrl ? `Video · ${steps}` : steps}</span>
          </span>
          <span className="break-words font-display text-lg font-bold leading-snug text-ink sm:text-xl">
            {tip.title}
          </span>
          <span className="break-words text-sm leading-relaxed text-muted">{tip.summary}</span>
          <span className="mt-auto pt-1 text-sm font-bold text-brand-dark dark:text-teal-200">
            {tip.videoUrl ? 'Ver video y pasos' : 'Ver los pasos'} <span aria-hidden="true">→</span>
          </span>
        </span>
      </button>
      {product && (
        <div className="mx-4 border-t border-line py-3 sm:mx-5">
          <TipProduct product={product} onAdd={onAdd} />
        </div>
      )}
    </article>
  );
}
