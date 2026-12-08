import { useEffect, useRef } from 'react';
import { TipVideo } from '@/components/TipVideo';
import type { Tip } from '@/data/tips';

interface TipVideoDialogProps {
  tip: Tip | null;
  onClose: () => void;
}

export function TipVideoDialog({ tip, onClose }: TipVideoDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !tip || dialog.open) return;
    dialog.showModal();
  }, [tip]);

  if (!tip) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tip-video-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-3xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-slate-950/75 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-4 p-5 sm:p-7">
        <div className="min-w-0">
          <p className="text-sm font-bold uppercase tracking-wider text-brand-dark dark:text-teal-200">
            Tutorial · {tip.topic}
          </p>
          <h2 id="tip-video-title" className="mt-1 break-words font-display text-xl font-bold sm:text-2xl">
            {tip.title}
          </h2>
        </div>
        <form method="dialog">
          <button
            type="submit"
            aria-label="Cerrar tutorial"
            className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface text-strong transition-colors hover:bg-line"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m18 6-12 12M6 6l12 12" />
            </svg>
          </button>
        </form>
      </div>

      <div className="px-5 sm:px-7">
        {tip.videoUrl ? (
          <TipVideo url={tip.videoUrl} title={tip.title} poster={tip.poster} />
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl bg-surface px-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <p className="font-semibold text-strong">El video de este tutorial todavía no está disponible.</p>
          </div>
        )}
      </div>

      <div className="p-5 sm:p-7">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Pasos del tutorial</h3>
        <ol className="flex flex-col gap-3">
          {tip.steps.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm leading-relaxed text-strong sm:text-base">
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  );
}
