import { formatMoney, formatPercent } from '@/lib/format';
import type { Product } from '@/types';
import type { Accounting } from '../lib/accounting';
import type { AdminSettings } from '../types';
import { cardClass, tdClass, thClass } from '../ui';
import { StatCard } from './StatCard';

interface SummaryTabProps {
  accounting: Accounting;
  settings: AdminSettings;
  products: Product[];
}

const signedTone = (value: number): 'positive' | 'negative' | 'neutral' =>
  value > 0 ? 'positive' : value < 0 ? 'negative' : 'neutral';

function formatMonth(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
}

interface BarProps {
  label: string;
  value: number;
  max: number;
  barClass: string;
}

function Bar({ label, value, max, barClass }: BarProps) {
  const width = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between gap-2 text-sm">
        <span className="text-strong">{label}</span>
        <strong>{formatMoney(value)}</strong>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-surface" role="img" aria-label={`${label}: ${formatMoney(value)}`}>
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

const TOP_SIZE = 5;

interface TopListProps {
  title: string;
  rows: { id: string; name: string; value: string; detail: string }[];
}

function TopList({ title, rows }: TopListProps) {
  return (
    <section className={`${cardClass} flex flex-col gap-3`} aria-label={title}>
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Todavía no hay ventas para comparar.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line text-sm">
          {rows.map((row, index) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 break-words"><span className="text-muted">{index + 1}.</span> <strong>{row.name}</strong></span>
              <span className="shrink-0 text-right"><strong>{row.value}</strong><span className="block text-xs text-muted">{row.detail}</span></span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function SummaryTab({ accounting, settings, products }: SummaryTabProps) {
  const { invested, net, balance, recovered } = accounting;
  const barMax = Math.max(invested, net);

  const alerts = products.flatMap((product) => {
    const stock = accounting.positions.get(product.id)?.stock ?? 0;
    const min = settings.minStock[product.id] ?? 0;
    if (stock < 0) return [{ product, stock, kind: 'Stock negativo: revisá los movimientos' }];
    if (min > 0 && stock <= min) return [{ product, stock, kind: `Bajo el mínimo (${min})` }];
    return [];
  });

  const nameById = new Map(products.map((product) => [product.id, `${product.name} · ${product.model}`]));
  const sold = [...accounting.productStats].map(([id, stats]) => ({ id, name: nameById.get(id) ?? id, ...stats }));
  const unitsText = (units: number) => `${units} ${units === 1 ? 'unidad' : 'unidades'}`;
  const topSold = [...sold].sort((a, b) => b.units - a.units).slice(0, TOP_SIZE)
    .map((row) => ({ id: row.id, name: row.name, value: unitsText(row.units), detail: `${formatMoney(row.revenue)} vendidos` }));
  const topProfit = sold.filter((row) => row.profit > 0).sort((a, b) => b.profit - a.profit).slice(0, TOP_SIZE)
    .map((row) => ({ id: row.id, name: row.name, value: formatMoney(row.profit), detail: `de ganancia en ${unitsText(row.units)}` }));

  return (
    <div className="flex flex-col gap-6">
      {invested === 0 && (
        <p role="status" className="rounded-2xl border border-dashed border-field bg-white p-5 text-[15px] text-strong dark:bg-slate-900">
          Todavía no registraste compras de stock. Cargalas en <strong>Movimientos</strong> para ver cuánto
          invertiste y cuánto vas recuperando.
        </p>
      )}

      <section className={`${cardClass} flex flex-col gap-5`} aria-label="Inversión contra resultado">
        <h2 className="font-display text-xl font-semibold">Inversión vs. resultado</h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          <div className="flex flex-col gap-4">
            <Bar label="Inversión (compras de stock)" value={invested} max={barMax} barClass="bg-field" />
            <Bar label="Recuperado con ganancias" value={net} max={barMax} barClass="bg-brand" />
          </div>
          <div className="flex flex-col gap-4">
            <Bar label="Ganancias (ganancia bruta)" value={Math.max(accounting.grossProfit, 0)} max={Math.max(accounting.grossProfit, accounting.losses + accounting.expenses)} barClass="bg-wa" />
            <Bar label="Pérdidas (mermas + gastos)" value={accounting.losses + accounting.expenses} max={Math.max(accounting.grossProfit, accounting.losses + accounting.expenses)} barClass="bg-danger" />
          </div>
        </div>
        {invested > 0 && (
          <p
            role="status"
            className={`rounded-[10px] px-4 py-3 text-[15px] font-medium ${balance >= 0 ? 'bg-brand-soft text-brand-deeper dark:text-teal-100' : 'bg-[#f5e3e0] text-danger dark:bg-red-950'}`}
          >
            {balance > 0
              ? `Ya recuperaste la inversión y la superaste por ${formatMoney(balance)}.`
              : balance === 0
                ? 'Ya recuperaste toda la inversión.'
                : `Todavía no recuperaste la inversión: te faltan ${formatMoney(-balance)}.`}
          </p>
        )}
      </section>

      <section aria-label="Resultado" className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <StatCard label="Ganancia de las ventas" value={formatMoney(accounting.net)} tone={signedTone(accounting.net)} hint="Ganancia bruta + envíos − mermas − gastos" />
        <StatCard label={balance > 0 ? 'Por encima de la inversión' : 'Falta recuperar'} value={formatMoney(Math.abs(balance))} tone={signedTone(balance)} hint={balance > 0 ? 'Ganancia − inversión' : 'Inversión − ganancia'} />
        <StatCard label="Ganancia bruta" value={formatMoney(accounting.grossProfit)} tone={signedTone(accounting.grossProfit)} hint="Ventas − costo de lo vendido" />
        <StatCard label="Ventas" value={formatMoney(accounting.revenue)} />
        <StatCard label="Envíos cobrados" value={formatMoney(accounting.shippingIncome)} hint="De pedidos concretados" />
        <StatCard label="Costo de lo vendido" value={formatMoney(accounting.cogs)} />
        <StatCard label="Pérdidas por mermas" value={formatMoney(accounting.losses)} tone={accounting.losses > 0 ? 'negative' : 'neutral'} hint="Valuadas al costo" />
        <StatCard label="Gastos" value={formatMoney(accounting.expenses)} />
      </section>

      <section className={`${cardClass} flex flex-col gap-4`} aria-label="Recupero de la inversión">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-semibold">Recupero de la inversión</h2>
          <span className="text-sm text-muted">
            Compras de stock: <strong className="text-ink">{formatMoney(invested)}</strong>
          </span>
        </div>
        {recovered !== null && (
          <div
            role="progressbar"
            aria-label="Porcentaje de la inversión recuperado"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.max(0, Math.round(recovered * 100)))}
            className="h-3 w-full overflow-hidden rounded-full bg-brand-soft"
          >
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.max(0, recovered * 100))}%` }} />
          </div>
        )}
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4 text-sm">
          <div>
            <dt className="text-muted">Efectivo disponible</dt>
            <dd className="font-display text-lg font-bold">{formatMoney(accounting.cash)}</dd>
          </div>
          <div>
            <dt className="text-muted">Stock valuado a costo</dt>
            <dd className="font-display text-lg font-bold">{formatMoney(accounting.stockValue)}</dd>
          </div>
          <div>
            <dt className="text-muted">Patrimonio (efectivo + stock)</dt>
            <dd className="font-display text-lg font-bold">{formatMoney(accounting.equity)}</dd>
          </div>
          <div>
            <dt className="text-muted">Inversión recuperada</dt>
            <dd className="font-display text-lg font-bold">{recovered === null ? '—' : formatPercent(recovered)}</dd>
          </div>
        </dl>
        <p className="text-[13px] text-muted">
          La inversión es todo lo que gastaste en stock. La ganancia de las ventas la va descontando: al pasar el 100 %, ya la
          recuperaste. Cada compra nueva de stock suma a la inversión.
        </p>
      </section>

      <section className={`${cardClass} flex flex-col gap-3`} aria-label="Alertas de stock">
        <h2 className="font-display text-xl font-semibold">Alertas de stock</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-muted">Sin alertas. Podés definir stocks mínimos en la pestaña Stock.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {alerts.map(({ product, stock, kind }) => (
              <li key={product.id} className="flex flex-wrap justify-between gap-2 rounded-[10px] bg-[#fdeed9] px-4 py-2.5 text-sm text-[#5a3a0a] dark:bg-amber-950 dark:text-amber-200">
                <span><strong>{product.name}</strong> · {product.model}</span>
                <span>{kind} · en stock: {stock}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <TopList title="Más vendidos" rows={topSold} />
        <TopList title="Más rentables" rows={topProfit} />
      </div>

      <section className={`${cardClass} flex flex-col gap-3`} aria-label="Resultado por mes">
        <h2 className="font-display text-xl font-semibold">Resultado por mes</h2>
        {accounting.months.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay ventas, mermas ni gastos registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr className="border-b border-line">
                  <th className={thClass}>Mes</th>
                  <th className={`${thClass} text-right`}>Ventas</th>
                  <th className={`${thClass} text-right`}>Envíos</th>
                  <th className={`${thClass} text-right`}>Costo</th>
                  <th className={`${thClass} text-right`}>Mermas</th>
                  <th className={`${thClass} text-right`}>Gastos</th>
                  <th className={`${thClass} text-right`}>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {[...accounting.months].reverse().map((month) => (
                  <tr key={month.month} className="border-b border-line last:border-0">
                    <td className={`${tdClass} capitalize`}>{formatMonth(month.month)}</td>
                    <td className={`${tdClass} text-right`}>{formatMoney(month.revenue)}</td>
                    <td className={`${tdClass} text-right`}>{formatMoney(month.shipping)}</td>
                    <td className={`${tdClass} text-right`}>{formatMoney(month.cogs)}</td>
                    <td className={`${tdClass} text-right`}>{formatMoney(month.losses)}</td>
                    <td className={`${tdClass} text-right`}>{formatMoney(month.expenses)}</td>
                    <td className={`${tdClass} text-right font-semibold ${month.net < 0 ? 'text-danger' : 'text-wa'}`}>
                      {formatMoney(month.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
