import { useMemo, useState } from 'react';
import { formatMoney, formatPercent } from '@/lib/format';
import { finalPrice } from '@/lib/pricing';
import { searchText } from '@/lib/text';
import type { Category, CategoryFilter, Product } from '@/types';
import type { Accounting } from '../lib/accounting';
import type { AdminSettings, MovementType } from '../types';
import { cardClass, inputClass, secondaryButton, tdClass, thClass } from '../ui';

interface StockTabProps {
  products: Product[];
  categories: Category[];
  accounting: Accounting;
  settings: AdminSettings;
  onSetMinStock: (productId: string, value: number) => Promise<string | null>;
  onQuickAction: (type: MovementType, productId: string) => void;
}

type StockStatus = 'negative' | 'out' | 'low' | 'ok';

const STATUS_LABEL: Record<StockStatus, string> = {
  negative: 'Negativo',
  out: 'Sin stock',
  low: 'Bajo mínimo',
  ok: 'OK',
};

const STATUS_CLASS: Record<StockStatus, string> = {
  negative: 'bg-[#f5e3e0] text-danger dark:bg-red-950',
  out: 'bg-[#f5e3e0] text-danger dark:bg-red-950',
  low: 'bg-[#fdeed9] text-[#6b4208] dark:bg-amber-950 dark:text-amber-200',
  ok: 'bg-brand-soft text-brand-dark',
};

function statusOf(stock: number, min: number): StockStatus {
  if (stock < 0) return 'negative';
  if (stock === 0) return 'out';
  if (min > 0 && stock <= min) return 'low';
  return 'ok';
}

export function StockTab({ products, categories, accounting, settings, onSetMinStock, onQuickAction }: StockTabProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const rows = useMemo(
    () =>
      products.map((product) => {
        const position = accounting.positions.get(product.id) ?? { stock: 0, avgCost: 0 };
        const min = settings.minStock[product.id] ?? 0;
        const price = finalPrice(product);
        return {
          product,
          stock: position.stock,
          avgCost: position.avgCost,
          min,
          price,
          margin: position.avgCost > 0 ? (price - position.avgCost) / price : null,
          value: position.stock * position.avgCost,
          status: statusOf(position.stock, min),
        };
      }),
    [products, accounting.positions, settings.minStock],
  );

  const visible = rows.filter((row) => {
    if (category !== 'all' && row.product.category !== category) return false;
    if (onlyAlerts && row.status === 'ok') return false;
    const term = searchText(query);
    if (!term) return true;
    return searchText(`${row.product.name} ${row.product.model} ${row.product.code}`).includes(term);
  });

  const totalUnits = visible.reduce((sum, row) => sum + row.stock, 0);
  const totalValue = visible.reduce((sum, row) => sum + row.value, 0);

  return (
    <div className={`${cardClass} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-[220px] flex-1 flex-col gap-1">
          <label htmlFor="stock-search" className="text-sm font-semibold">Buscar</label>
          <input id="stock-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Producto, modelo o código" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="stock-category" className="text-sm font-semibold">Categoría</label>
          <select id="stock-category" value={category} onChange={(e) => setCategory(e.target.value as CategoryFilter)} className={inputClass}>
            <option value="all">Todas</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={onlyAlerts} onChange={(e) => setOnlyAlerts(e.target.checked)} className="h-5 w-5 accent-brand" />
          Solo con alertas
        </label>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {visible.map((row) => (
          <li key={row.product.id} className="rounded-xl border border-line p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words font-semibold">{row.product.name}</h3>
                <p className="text-sm text-muted">Modelo {row.product.model} · {row.product.size}</p>
                <p className="text-xs text-muted">Código: {row.product.code}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[row.status]}`}>
                {STATUS_LABEL[row.status]}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Stock</dt>
                <dd className="font-semibold">{row.stock}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Stock mínimo</dt>
                <dd>
                  <label className="sr-only" htmlFor={`mobile-min-${row.product.id}`}>Stock mínimo de {row.product.name}</label>
                  <input
                    key={`${row.product.id}-${row.min}`}
                    id={`mobile-min-${row.product.id}`}
                    type="number"
                    min={0}
                    step={1}
                    defaultValue={row.min}
                    onBlur={(event) => {
                      const value = Math.max(0, Math.floor(Number(event.target.value) || 0));
                      if (value !== row.min) void onSetMinStock(row.product.id, value);
                    }}
                    className="h-10 w-full rounded-[10px] border border-field bg-white px-2 text-sm text-ink dark:bg-slate-950"
                  />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Costo promedio</dt>
                <dd>{row.avgCost > 0 ? formatMoney(row.avgCost) : 'Sin costo'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Precio</dt>
                <dd>{formatMoney(row.price)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Margen</dt>
                <dd>{row.margin === null ? '—' : formatPercent(row.margin)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Valor en stock</dt>
                <dd>{formatMoney(row.value)}</dd>
              </div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => onQuickAction('purchase', row.product.id)} className={`${secondaryButton} flex-1 !px-3`}>Ingresar</button>
              <button type="button" onClick={() => onQuickAction('sale', row.product.id)} className={`${secondaryButton} flex-1 !px-3`}>Vender</button>
              <button type="button" onClick={() => onQuickAction('loss', row.product.id)} className={`${secondaryButton} flex-1 !px-3`}>Merma</button>
            </div>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="py-8 text-center text-sm text-muted">No hay productos con ese filtro.</li>
        )}
        <li className="rounded-xl bg-surface p-3 text-sm">
          <p>Total de unidades: <strong>{totalUnits}</strong></p>
          <p>Valor total en stock: <strong>{formatMoney(totalValue)}</strong></p>
        </li>
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[980px] border-collapse">
          <thead>
            <tr className="border-b border-line">
              <th className={thClass}>Producto</th>
              <th className={`${thClass} text-right`}>Stock</th>
              <th className={`${thClass} text-right`}>Mínimo</th>
              <th className={`${thClass} text-right`}>Costo prom.</th>
              <th className={`${thClass} text-right`}>Precio</th>
              <th className={`${thClass} text-right`}>Margen</th>
              <th className={`${thClass} text-right`}>Valor en stock</th>
              <th className={thClass}>Estado</th>
              <th className={thClass}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.product.id} className="border-b border-line">
                <td className={tdClass}>
                  <div className="font-semibold">{row.product.name}</div>
                  <div className="text-xs text-muted">Modelo {row.product.model} · Cód. {row.product.code} · {row.product.size}</div>
                </td>
                <td className={`${tdClass} text-right font-semibold`}>{row.stock}</td>
                <td className={`${tdClass} text-right`}>
                  <label className="sr-only" htmlFor={`min-${row.product.id}`}>Stock mínimo de {row.product.name}</label>
                  {/* Se guarda al salir del campo; el key lo reinicia cuando el servidor devuelve otro valor. */}
                  <input
                    key={`${row.product.id}-${row.min}`}
                    id={`min-${row.product.id}`}
                    type="number"
                    min={0}
                    step={1}
                    defaultValue={row.min}
                    onBlur={(e) => {
                      const value = Math.max(0, Math.floor(Number(e.target.value) || 0));
                      if (value !== row.min) void onSetMinStock(row.product.id, value);
                    }}
                    className="h-10 w-20 rounded-[10px] border border-field bg-white px-2 text-right text-sm text-ink dark:bg-slate-950"
                  />
                </td>
                <td className={`${tdClass} text-right`}>{row.avgCost > 0 ? formatMoney(row.avgCost) : 'Sin costo'}</td>
                <td className={`${tdClass} text-right`}>{formatMoney(row.price)}</td>
                <td className={`${tdClass} text-right`}>{row.margin === null ? '—' : formatPercent(row.margin)}</td>
                <td className={`${tdClass} text-right`}>{formatMoney(row.value)}</td>
                <td className={tdClass}>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[row.status]}`}>
                    {STATUS_LABEL[row.status]}
                  </span>
                </td>
                <td className={tdClass}>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => onQuickAction('purchase', row.product.id)} className={`${secondaryButton} !px-3`}>Ingresar</button>
                    <button type="button" onClick={() => onQuickAction('sale', row.product.id)} className={`${secondaryButton} !px-3`}>Vender</button>
                    <button type="button" onClick={() => onQuickAction('loss', row.product.id)} className={`${secondaryButton} !px-3`}>Merma</button>
                  </div>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-sm text-muted">No hay productos con ese filtro.</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className={`${tdClass} font-semibold`}>Total ({visible.length} productos)</td>
              <td className={`${tdClass} text-right font-semibold`}>{totalUnits}</td>
              <td colSpan={4} />
              <td className={`${tdClass} text-right font-semibold`}>{formatMoney(totalValue)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
