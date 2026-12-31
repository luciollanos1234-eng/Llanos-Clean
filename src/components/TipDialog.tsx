import { useEffect, useRef, useState } from 'react';
import { TipVideo } from '@/components/TipVideo';
import type { Product, Tip } from '@/types';
import { TipProduct } from './TipProduct';

interface TipDialogProps {
  tip: Tip;
  product?: Product;
  onAdd: (productId: string) => boolean;
  onClose: () => void;
}

/** Tip completo: video o foto, pasos y producto. */
export function TipDialog({ tip, product, onAdd, onClose }: TipDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // La página de atrás no se desplaza mientras se lee el tip.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const share = async () => {
    const url = `${window.location.origin}/tips?tip=${encodeURIComponent(tip.id)}`;
    try {
      if (navigator.share) await navigator.share({ title: tip.title, text: tip.summary, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // La persona cerró el menú de compartir.
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tip-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
      className="m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-3xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-slate-950/75 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-5 p-4 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-wider text-brand-dark dark:text-teal-200">{tip.topic}</p>
            <h2 id="tip-title" className="mt-1 break-words font-display text-xl font-bold sm:text-2xl">{tip.title}</h2>
            <p className="mt-2 break-words text-sm leading-relaxed text-muted sm:text-base">{tip.summary}</p>
          </div>
          <form method="dialog">
            <button
              type="submit"
              aria-label="Cerrar tip"
              className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface text-strong transition-colors hover:bg-line"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="m18 6-12 12M6 6l12 12" />
              </svg>
            </button>
          </form>
        </div>

        {tip.videoUrl ? (
          <TipVideo url={tip.videoUrl} title={tip.title} poster={tip.poster} />
        ) : (
          tip.poster && <img src={tip.poster} alt="" decoding="async" className="max-h-80 w-full rounded-xl bg-surface object-contain" />
        )}

        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Paso a paso</h3>
          <ol className="flex flex-col gap-3">
            {tip.steps.map((step, index) => (
              <li key={index} className="flex gap-3 text-base leading-relaxed text-strong">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                  {index + 1}
                </span>
                <span className="min-w-0 break-words">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {product && (
          <div className="rounded-2xl bg-surface p-4">
            <TipProduct product={product} onAdd={onAdd} />
          </div>
        )}

        <button
          type="button"
          onClick={() => void share()}
          className="min-h-11 rounded-xl border border-brand px-5 text-sm font-bold text-brand-dark transition-colors hover:bg-brand-soft dark:text-teal-200 sm:self-start"
        >
          <span aria-live="polite">{copied ? 'Link copiado' : 'Compartir este tip'}</span>
        </button>
      </div>
    </dialog>
  );
}
