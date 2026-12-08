import { useMemo, useRef, useState, type FormEvent } from 'react';
import { formatMoney } from '@/lib/format';
import { isValidImageUrl } from '@/lib/imageUrl';
import { finalPrice } from '@/lib/pricing';
import type { Category, CategoryId, Product, ProductDraft } from '@/types';
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton, tdClass, thClass } from '../ui';

interface ProductsTabProps {
  products: Product[];
  categories: Category[];
  onAdd: (product: ProductDraft) => Promise<string | null>;
  onEdit: (id: string, product: ProductDraft) => Promise<string | null>;
}

const emptyDraft = (categories: Category[]): ProductDraft => ({
  category: categories[0]?.id ?? '',
  name: '',
  model: '',
  code: '',
  size: '',
  active: true,
  price: 0,
  discount: 0,
  description: '',
  image: '',
});

function draftFromProduct(product: Product): ProductDraft {
  const { id: _id, ...draft } = product;
  return draft;
}

export function ProductsTab({ products, categories, onAdd, onEdit }: ProductsTabProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProductDraft>(() => emptyDraft(categories));
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const previewUrl = draft.image?.trim() ?? '';

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      `${product.name} ${product.model} ${product.code} ${product.size}`.toLowerCase().includes(term),
    );
  }, [products, query]);

  const reset = () => {
    setEditingId(null);
    setDraft(emptyDraft(categories));
    setError(null);
  };

  const startEditing = (product: Product) => {
    setEditingId(product.id);
    setDraft(draftFromProduct(product));
    setError(null);
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!draft.name.trim() || !draft.model.trim() || !draft.code.trim() || !draft.size.trim()) {
      setError('Completá nombre, modelo, código y presentación.');
      return;
    }
    if (!Number.isFinite(draft.price) || draft.price < 0 || !Number.isFinite(draft.discount) || draft.discount < 0 || draft.discount > 100) {
      setError('Revisá el precio y el descuento (de 0 a 100%).');
      return;
    }

    setBusy(true);
    const failure = editingId ? await onEdit(editingId, draft) : await onAdd(draft);
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }
    reset();
    setMessage(editingId ? 'Producto actualizado.' : 'Producto agregado al catálogo.');
  };

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} onSubmit={save} className={`${cardClass} scroll-mt-24 flex flex-col gap-4`}>
        <div>
          <h2 className="font-display text-xl font-semibold">{editingId ? 'Editar producto' : 'Agregar producto'}</h2>
          <p className="mt-1 text-sm text-muted">
            Los cambios se guardan en el servidor y se usan en la tienda y en los próximos pedidos.
          </p>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="product-name" className={labelClass}>Nombre</label>
            <input id="product-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={120} required className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="product-category" className={labelClass}>Categoría</label>
            <select id="product-category" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as CategoryId })} className={inputClass}>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="product-model" className={labelClass}>Modelo</label>
            <input id="product-model" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} maxLength={80} required className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="product-code" className={labelClass}>Código</label>
            <input id="product-code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} maxLength={40} required className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="product-size" className={labelClass}>Presentación</label>
            <input id="product-size" value={draft.size} onChange={(e) => setDraft({ ...draft, size: e.target.value })} maxLength={80} required className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="product-price" className={labelClass}>Precio de lista ($)</label>
            <input id="product-price" type="number" min={0} step="any" value={draft.price} onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })} required className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="product-discount" className={labelClass}>Descuento (%)</label>
            <input id="product-discount" type="number" min={0} max={100} step="any" value={draft.discount} onChange={(e) => setDraft({ ...draft, discount: Number(e.target.value) })} required className={inputClass} />
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} className="h-5 w-5 accent-brand" />
            Publicado en la tienda
          </label>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="product-image" className={labelClass}>Foto (opcional)</label>
            <input id="product-image" type="text" inputMode="url" value={draft.image ?? ''} onChange={(e) => { setDraft({ ...draft, image: e.target.value }); setFailedPreviewUrl(null); }} maxLength={400} placeholder="/productos/limpiavidrios.jpg o https://…" className={inputClass} />
            <span className="text-xs text-muted">Subí la foto a la carpeta public/productos del proyecto y escribí su ruta, o pegá un link https. Mejor cuadrada, fondo claro y menos de 300 KB.</span>
            {previewUrl && !isValidImageUrl(previewUrl) && (
              <p role="status" className="text-sm text-danger">Ingresá una ruta que empiece con / o una URL https válida.</p>
            )}
            {previewUrl && isValidImageUrl(previewUrl) && (
              <div className="mt-2 flex flex-col gap-2">
                <span className="text-sm font-semibold">Vista previa</span>
                {failedPreviewUrl === previewUrl ? (
                  <p role="status" className="text-sm text-danger">No se pudo cargar la imagen. Revisá la ruta o la URL.</p>
                ) : (
                  <img
                    key={previewUrl}
                    src={previewUrl}
                    alt={`Vista previa de ${draft.name || 'producto'}`}
                    decoding="async"
                    className="h-40 w-full max-w-xs rounded-lg border border-line bg-white object-contain p-2"
                    onError={() => setFailedPreviewUrl(previewUrl)}
                  />
                )}
              </div>
            )}
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="product-description" className={labelClass}>Descripción</label>
            <textarea id="product-description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={500} rows={3} className={`${inputClass} h-auto py-2`} />
          </div>
        </div>

        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {message && <p role="status" className="text-sm font-medium text-wa">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar producto'}
          </button>
          {editingId && <button type="button" onClick={reset} className={secondaryButton}>Cancelar edición</button>}
        </div>
      </form>

      <section className={`${cardClass} flex flex-col gap-4`} aria-label="Lista de productos">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">Productos y lista de precios</h2>
            <p className="mt-1 text-sm text-muted">{products.length} productos cargados; los no publicados permanecen disponibles para el historial y el stock.</p>
          </div>
          <div className="flex w-full flex-col gap-1 sm:w-auto sm:min-w-[220px]">
            <label htmlFor="products-search" className={labelClass}>Buscar</label>
            <input id="products-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre, modelo o código" className={inputClass} />
          </div>
        </div>

        <ul className="flex flex-col gap-3 md:hidden">
          {visible.map((product) => (
            <li key={product.id} className="rounded-xl border border-line p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="break-words font-semibold">{product.name}</h3>
                  <p className="text-sm text-muted">Modelo {product.model} · {product.size}</p>
                  <p className="text-xs text-muted">Código: {product.code}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${product.active ? 'bg-brand-soft text-brand-dark dark:text-teal-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200'}`}>
                  {product.active ? 'Publicado' : 'Pausado'}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-muted">Lista</dt>
                  <dd className="font-semibold">{formatMoney(product.price)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Oferta</dt>
                  <dd>{product.discount > 0 ? `${formatMoney(finalPrice(product))} (${product.discount}% dto.)` : '—'}</dd>
                </div>
              </dl>
              <button type="button" onClick={() => startEditing(product)} className={`${secondaryButton} mt-3 w-full`}>
                Editar
              </button>
            </li>
          ))}
          {visible.length === 0 && (
            <li className="py-8 text-center text-sm text-muted">No se encontraron productos.</li>
          )}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[850px] border-collapse">
            <thead>
              <tr className="border-b border-line">
                <th className={thClass}>Producto</th>
                <th className={thClass}>Código</th>
                <th className={`${thClass} text-right`}>Lista</th>
                <th className={`${thClass} text-right`}>Oferta</th>
                <th className={thClass}>Estado</th>
                <th className={thClass}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((product) => (
                <tr key={product.id} className="border-b border-line">
                  <td className={tdClass}>
                    <div className="font-semibold">{product.name}</div>
                    <div className="text-xs text-muted">Modelo {product.model} · {product.size}</div>
                  </td>
                  <td className={tdClass}>{product.code}</td>
                  <td className={`${tdClass} text-right`}>{formatMoney(product.price)}</td>
                  <td className={`${tdClass} text-right`}>
                    {product.discount > 0 ? `${formatMoney(finalPrice(product))} (${product.discount}% dto.)` : '—'}
                  </td>
                  <td className={tdClass}>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${product.active ? 'bg-brand-soft text-brand-dark dark:text-teal-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200'}`}>
                      {product.active ? 'Publicado' : 'Pausado'}
                    </span>
                  </td>
                  <td className={tdClass}>
                    <button
                      type="button"
                      onClick={() => startEditing(product)}
                      className={secondaryButton}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-muted">No se encontraron productos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
