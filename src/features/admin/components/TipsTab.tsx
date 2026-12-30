import { useRef, useState, type FormEvent } from 'react';
import { CATEGORY_COLOR_LABELS, CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import { findTipProduct } from '@/lib/tips';
import type { CategoryColor, Product, Tip, TipDraft } from '@/types';
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from '../ui';
import { MediaField } from './MediaField';

interface TipsTabProps {
  tips: Tip[];
  products: Product[];
  onAdd: (tip: TipDraft) => Promise<string | null>;
  onEdit: (id: string, tip: TipDraft) => Promise<string | null>;
  onDelete: (id: string) => Promise<string | null>;
}

/** Lo que se edita: los pasos se escriben uno por línea. */
interface TipForm {
  title: string;
  topic: string;
  color: CategoryColor;
  summary: string;
  steps: string;
  videoUrl: string;
  poster: string;
  productId: string;
  featured: boolean;
  active: boolean;
}

const EMPTY: TipForm = {
  title: '', topic: '', color: 'teal', summary: '', steps: '', videoUrl: '', poster: '', productId: '', featured: false, active: true,
};

export function TipsTab({ tips, products, onAdd, onEdit, onDelete }: TipsTabProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TipForm>(EMPTY);
  const [formVersion, setFormVersion] = useState(0);
  const [uploading, setUploading] = useState({ video: false, poster: false });
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const waiting = uploading.video || uploading.poster;
  const topics = [...new Set(tips.map((tip) => tip.topic))];

  const update = <K extends keyof TipForm,>(field: K, value: TipForm[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const load = (id: string | null, next: TipForm) => {
    setEditingId(id);
    setForm(next);
    setFormVersion((version) => version + 1);
    setError(null);
  };

  const startEditing = (tip: Tip) => {
    load(tip.id, {
      title: tip.title,
      topic: tip.topic,
      color: tip.color,
      summary: tip.summary,
      steps: tip.steps.join('\n'),
      videoUrl: tip.videoUrl ?? '',
      poster: tip.poster ?? '',
      productId: tip.productId ?? findTipProduct(tip, products)?.id ?? '',
      featured: tip.featured === true,
      active: tip.active,
    });
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const steps = form.steps.split('\n').map((step) => step.trim()).filter(Boolean);
    if (steps.length === 0) {
      setError('Escribí al menos un paso.');
      return;
    }
    setBusy(true);
    const draft: TipDraft = { ...form, steps };
    const failure = editingId ? await onEdit(editingId, draft) : await onAdd(draft);
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }
    load(null, EMPTY);
    setMessage(editingId ? 'Tip actualizado.' : 'Tip agregado.');
  };

  const remove = async (tip: Tip) => {
    if (!window.confirm(`¿Eliminar el tip “${tip.title}”?`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const failure = await onDelete(tip.id);
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }
    if (editingId === tip.id) load(null, EMPTY);
    setMessage('Tip eliminado.');
  };

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} onSubmit={(event) => void save(event)} className={`${cardClass} flex scroll-mt-32 flex-col gap-4`}>
        <div>
          <h2 className="font-display text-xl font-semibold">{editingId ? 'Editar tip' : 'Agregar tip'}</h2>
          <p className="mt-1 text-sm text-muted">Aparecen en la página “Tips de uso” de la tienda.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1 md:col-span-2">
            <label htmlFor="tip-form-title" className={labelClass}>Título</label>
            <input id="tip-form-title" value={form.title} onChange={(e) => update('title', e.target.value)} maxLength={120} required placeholder="3 pasos para vidrios sin marcas" className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="tip-topic" className={labelClass}>Tema</label>
            <input id="tip-topic" list="tip-topics" value={form.topic} onChange={(e) => update('topic', e.target.value)} maxLength={40} required placeholder="Cocina, Baño, Pisos…" className={inputClass} />
            <datalist id="tip-topics">{topics.map((topic) => <option key={topic} value={topic} />)}</datalist>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="tip-color" className={labelClass}>Color del tema</label>
            <select id="tip-color" value={form.color} onChange={(e) => update('color', e.target.value as CategoryColor)} className={inputClass}>
              {Object.entries(CATEGORY_COLOR_LABELS).map(([color, label]) => <option key={color} value={color}>{label}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 md:col-span-2">
            <label htmlFor="tip-summary" className={labelClass}>Resumen</label>
            <textarea id="tip-summary" value={form.summary} onChange={(e) => update('summary', e.target.value)} maxLength={300} required rows={2} className={`${inputClass} h-auto py-2`} />
          </div>
          <div className="flex flex-col gap-1 md:col-span-2">
            <label htmlFor="tip-steps" className={labelClass}>Pasos (uno por línea)</label>
            <textarea id="tip-steps" value={form.steps} onChange={(e) => update('steps', e.target.value)} required rows={5} placeholder={'Rociá el producto sobre la superficie.\nPasá un paño limpio.'} className={`${inputClass} h-auto py-2`} />
          </div>
          <div className="flex flex-col gap-1 md:col-span-2">
            <label htmlFor="tip-product" className={labelClass}>Producto recomendado (opcional)</label>
            <select id="tip-product" value={form.productId} onChange={(e) => update('productId', e.target.value)} className={inputClass}>
              <option value="">Ninguno</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {product.size}{product.active ? '' : ' (pausado)'}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div key={formVersion} className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <MediaField
            id="tip-video"
            kind="video"
            label="Video (opcional)"
            help="MP4 o WebM de hasta 50 MB, o un link de YouTube."
            value={form.videoUrl}
            onChange={(value) => update('videoUrl', value)}
            onUploading={(video) => setUploading((current) => ({ ...current, video }))}
          />
          <MediaField
            id="tip-poster"
            kind="image"
            label="Foto de portada (opcional)"
            help="Mejor horizontal. Los videos de YouTube ya traen la suya."
            value={form.poster}
            onChange={(value) => update('poster', value)}
            onUploading={(poster) => setUploading((current) => ({ ...current, poster }))}
          />
        </div>
        <div className="flex flex-wrap gap-x-6">
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.active} onChange={(e) => update('active', e.target.checked)} className="h-5 w-5 accent-brand" />
            Publicado en la tienda
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.featured} onChange={(e) => update('featured', e.target.checked)} className="h-5 w-5 accent-brand" />
            Destacado (reemplaza al actual)
          </label>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {message && <p role="status" className="text-sm font-medium text-wa">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || waiting} className={primaryButton}>
            {busy ? 'Guardando…' : waiting ? 'Esperando el archivo…' : editingId ? 'Guardar cambios' : 'Agregar tip'}
          </button>
          {editingId && <button type="button" onClick={() => load(null, EMPTY)} className={secondaryButton}>Cancelar edición</button>}
        </div>
      </form>

      <section className={`${cardClass} flex flex-col gap-4`} aria-label="Lista de tips">
        <h2 className="font-display text-xl font-semibold">Tips cargados ({tips.length})</h2>
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {tips.map((tip) => (
            <li key={tip.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-line p-3">
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className={`rounded-full px-2.5 py-1 ${CATEGORY_COLOR_STYLES[tip.color]}`}>{tip.topic}</span>
                {tip.featured && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-dark dark:text-teal-200">Destacado</span>}
                {tip.videoUrl && <span className="rounded-full border border-line px-2.5 py-1 text-muted">Con video</span>}
                {!tip.active && <span className="rounded-full border border-line px-2.5 py-1 text-muted">Pausado</span>}
              </div>
              <div className="min-w-0">
                <h3 className="break-words font-semibold">{tip.title}</h3>
                <p className="mt-1 break-words text-sm text-muted">{tip.summary}</p>
              </div>
              <div className="mt-auto flex gap-2">
                <button type="button" disabled={busy} onClick={() => startEditing(tip)} className={`${secondaryButton} flex-1`}>Editar</button>
                <button type="button" disabled={busy} onClick={() => void remove(tip)} className={`${secondaryButton} flex-1`}>Eliminar</button>
              </div>
            </li>
          ))}
        </ul>
        {tips.length === 0 && <p className="py-8 text-center text-sm text-muted">Todavía no hay tips.</p>}
      </section>
    </div>
  );
}
