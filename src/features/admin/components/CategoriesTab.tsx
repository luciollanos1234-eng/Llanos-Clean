import { useRef, useState, type FormEvent } from 'react';
import { CATEGORY_COLOR_LABELS, CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import type { Category, CategoryColor, CategoryDraft, Product } from '@/types';
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton, tdClass, thClass } from '../ui';

interface CategoriesTabProps {
  categories: Category[];
  products: Product[];
  onAdd: (category: CategoryDraft) => Promise<string | null>;
  onEdit: (id: string, category: CategoryDraft) => Promise<string | null>;
  onDelete: (id: string) => Promise<string | null>;
}

const emptyDraft = (): CategoryDraft => ({ label: '', color: 'teal' });

export function CategoriesTab({ categories, products, onAdd, onEdit, onDelete }: CategoriesTabProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const countProducts = (categoryId: string) =>
    products.filter((product) => product.category === categoryId).length;

  const reset = () => {
    setEditingId(null);
    setDraft(emptyDraft());
    setError(null);
  };

  const startEditing = (category: Category) => {
    setEditingId(category.id);
    setDraft({ label: category.label, color: category.color });
    setError(null);
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!draft.label.trim()) {
      setError('Ingresá el nombre de la categoría.');
      return;
    }

    setBusy(true);
    const failure = editingId ? await onEdit(editingId, draft) : await onAdd(draft);
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }
    const wasEditing = editingId !== null;
    reset();
    setMessage(wasEditing ? 'Categoría actualizada.' : 'Categoría agregada.');
  };

  const remove = async (category: Category) => {
    if (countProducts(category.id) > 0) return;
    if (!window.confirm(`¿Eliminar la categoría “${category.label}”?`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const failure = await onDelete(category.id);
    setBusy(false);
    if (failure) setError(failure);
    else setMessage('Categoría eliminada.');
  };

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} onSubmit={save} className={`${cardClass} scroll-mt-24 flex flex-col gap-4`}>
        <div>
          <h2 className="font-display text-xl font-semibold">{editingId ? 'Editar categoría' : 'Agregar categoría'}</h2>
          <p className="mt-1 text-sm text-muted">
            Las categorías se actualizan en los filtros de la tienda y en la edición de productos.
          </p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="category-label" className={labelClass}>Nombre</label>
            <input
              id="category-label"
              value={draft.label}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
              maxLength={60}
              required
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="category-color" className={labelClass}>Color</label>
            <select
              id="category-color"
              value={draft.color}
              onChange={(event) => setDraft({ ...draft, color: event.target.value as CategoryColor })}
              className={inputClass}
            >
              {Object.entries(CATEGORY_COLOR_LABELS).map(([color, label]) => (
                <option key={color} value={color}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {message && <p role="status" className="text-sm font-medium text-wa">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar categoría'}
          </button>
          {editingId && <button type="button" onClick={reset} className={secondaryButton}>Cancelar edición</button>}
        </div>
      </form>

      <section className={`${cardClass} flex flex-col gap-4`} aria-label="Lista de categorías">
        <div>
          <h2 className="font-display text-xl font-semibold">Categorías</h2>
          <p className="mt-1 text-sm text-muted">
            Para eliminar una categoría, primero reasigná o quitá sus productos.
          </p>
        </div>
        <ul className="flex flex-col gap-3 md:hidden">
          {categories.map((category) => {
            const productCount = countProducts(category.id);
            return (
              <li key={category.id} className="rounded-xl border border-line p-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="break-words font-semibold">{category.label}</h3>
                  <span className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${CATEGORY_COLOR_STYLES[category.color]}`}>
                    {CATEGORY_COLOR_LABELS[category.color]}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  {productCount} {productCount === 1 ? 'producto' : 'productos'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startEditing(category)}
                    className={`${secondaryButton} flex-1`}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={busy || productCount > 0}
                    title={productCount > 0 ? 'Reasigná los productos antes de eliminar esta categoría.' : undefined}
                    onClick={() => void remove(category)}
                    className={`${secondaryButton} flex-1`}
                  >
                    Eliminar
                  </button>
                </div>
              </li>
            );
          })}
          {categories.length === 0 && (
            <li className="py-8 text-center text-sm text-muted">Todavía no hay categorías.</li>
          )}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[620px] border-collapse">
            <thead>
              <tr className="border-b border-line">
                <th className={thClass}>Nombre</th>
                <th className={thClass}>Color</th>
                <th className={`${thClass} text-right`}>Productos</th>
                <th className={thClass}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => {
                const productCount = countProducts(category.id);
                return (
                  <tr key={category.id} className="border-b border-line">
                    <td className={`${tdClass} font-semibold`}>{category.label}</td>
                    <td className={tdClass}>
                      <span className={`rounded-md px-2.5 py-1 text-xs font-semibold ${CATEGORY_COLOR_STYLES[category.color]}`}>
                        {CATEGORY_COLOR_LABELS[category.color]}
                      </span>
                    </td>
                    <td className={`${tdClass} text-right`}>{productCount}</td>
                    <td className={tdClass}>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEditing(category)}
                          className={secondaryButton}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={busy || productCount > 0}
                          title={productCount > 0 ? 'Reasigná los productos antes de eliminar esta categoría.' : undefined}
                          onClick={() => void remove(category)}
                          className={secondaryButton}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
