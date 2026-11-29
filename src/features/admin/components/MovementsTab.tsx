import { useMemo, useState } from 'react';
import { formatMoney } from '@/lib/format';
import type { Product } from '@/types';
import { MOVEMENT_LABELS, MOVEMENT_TYPES } from '../constants';
import type { Accounting } from '../lib/accounting';
import { movementAmount } from '../lib/export';
import type { MovementType, NewMovement } from '../types';
import { cardClass, inputClass, secondaryButton, tdClass, thClass } from '../ui';
import { MovementForm } from './MovementForm';

interface MovementsTabProps {
  products: Product[];
  accounting: Accounting;
  draft: { type: MovementType; productId: string; key: number };
  onAdd: (movement: NewMovement) => Promise<string | null>;
  onDelete: (id: string) => Promise<string | null>;
}

const PAGE_SIZE = 100;

export function MovementsTab({ products, accounting, draft, onAdd, onDelete }: MovementsTabProps) {
  const [filter, setFilter] = useState<MovementType | 'all'>('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const history = useMemo(
    () =>
      [...accounting.ledger]
        .reverse()
        .filter((entry) => filter === 'all' || entry.movement.type === filter),
    [accounting.ledger, filter],
  );

  const handleDelete = async (id: string) => {
    if (!window.confirm('¿Eliminar este movimiento? El stock y los resultados se recalculan.')) return;
    setDeleteError(await onDelete(id));
  };

  return (
    <div className="flex flex-col gap-6">
      <MovementForm
        key={draft.key}
        products={products}
        positions={accounting.positions}
        initialType={draft.type}
        initialProductId={draft.productId}
        onSubmit={onAdd}
      />

      <section className={`${cardClass} flex flex-col gap-4`} aria-label="Historial de movimientos">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-xl font-semibold">Historial</h2>
          <div className="flex flex-col gap-1">
            <label htmlFor="history-filter" className="text-sm font-semibold">Filtrar por tipo</label>
            <select id="history-filter" value={filter} onChange={(e) => { setFilter(e.target.value as MovementType | 'all'); setLimit(PAGE_SIZE); }} className={inputClass}>
              <option value="all">Todos</option>
              {MOVEMENT_TYPES.map((t) => (
                <option key={t} value={t}>{MOVEMENT_LABELS[t]}</option>
              ))}
            </select>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay movimientos registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr className="border-b border-line">
                  <th className={thClass}>Fecha</th>
                  <th className={thClass}>Tipo</th>
                  <th className={thClass}>Detalle</th>
                  <th className={`${thClass} text-right`}>Cant.</th>
                  <th className={`${thClass} text-right`}>Importe</th>
                  <th className={thClass}><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, limit).map((entry) => {
                  const { movement } = entry;
                  const product = 'productId' in movement ? productById.get(movement.productId) : undefined;
                  const amount = movementAmount(entry);
                  return (
                    <tr key={movement.id} className="border-b border-line last:border-0">
                      <td className={tdClass}>{movement.date}</td>
                      <td className={tdClass}>{MOVEMENT_LABELS[movement.type]}</td>
                      <td className={tdClass}>
                        {product ? <span className="font-semibold">{product.name} · {product.model}</span> : null}
                        {movement.note && <div className="text-xs text-muted">{movement.note}</div>}
                      </td>
                      <td className={`${tdClass} text-right`}>{'quantity' in movement ? movement.quantity : ''}</td>
                      <td className={`${tdClass} text-right font-semibold ${amount < 0 ? 'text-danger' : 'text-wa'}`}>
                        {formatMoney(amount)}
                      </td>
                      <td className={tdClass}>
                        {movement.type === 'sale' && movement.orderId ? (
                          <span className="text-xs text-muted">Desde pedido</span>
                        ) : (
                          <button type="button" onClick={() => handleDelete(movement.id)} className={`${secondaryButton} !px-3`}>
                            Eliminar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {deleteError && <p role="alert" className="text-sm font-medium text-danger">{deleteError}</p>}

        {history.length > limit && (
          <div>
            <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className={secondaryButton}>
              Mostrar más ({history.length - limit} restantes)
            </button>
          </div>
        )}
        <p className="text-xs text-muted">
          Importes: ventas y aportes suman; compras y gastos restan caja; las mermas se muestran como pérdida al costo.
        </p>
      </section>
    </div>
  );
}
