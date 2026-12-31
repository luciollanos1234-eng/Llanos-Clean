import { useMemo, useState } from 'react';
import { formatMoney } from '@/lib/format';
import type { Product } from '@/types';
import { MOVEMENT_LABELS, MOVEMENT_TYPES } from '../constants';
import type { Accounting } from '../lib/accounting';
import { movementAmount } from '../lib/export';
import type { Movement, MovementType, NewMovement, PurchaseBatch } from '../types';
import { EXPENSE_CATEGORIES, expenseCategory } from '../expenseCategories';
import { cardClass, inputClass, secondaryButton, tdClass, thClass } from '../ui';
import { MovementForm } from './MovementForm';
import { PurchaseForm } from './PurchaseForm';

interface MovementsTabProps {
  products: Product[];
  accounting: Accounting;
  draft: { type: MovementType; productId: string; key: number };
  onAdd: (movement: NewMovement) => Promise<string | null>;
  onAddPurchase: (purchase: PurchaseBatch) => Promise<string | null>;
  onUpdate: (id: string, movement: NewMovement) => Promise<string | null>;
  onDelete: (id: string) => Promise<string | null>;
}

const PAGE_SIZE = 100;

export function MovementsTab({ products, accounting, draft, onAdd, onAddPurchase, onUpdate, onDelete }: MovementsTabProps) {
  const [filter, setFilter] = useState<MovementType | 'all'>('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Movement | null>(null);

  const [purchasing, setPurchasing] = useState(false);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const expenseTotals = useMemo(() => {
    const totals = new Map(EXPENSE_CATEGORIES.map(({ id }) => [id, 0]));
    for (const entry of accounting.ledger) {
      if (entry.movement.type !== 'expense') continue;
      const category = expenseCategory(entry.movement.expenseCategory).id;
      totals.set(category, (totals.get(category) ?? 0) + entry.movement.amount);
    }
    return totals;
  }, [accounting.ledger]);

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
      {accounting.expenses > 0 && (
        <section className={`${cardClass} flex flex-col gap-3`} aria-label="Gastos acumulados por categoría">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">Gastos por categoría</h2>
            <strong className="text-sm">{formatMoney(accounting.expenses)} en total</strong>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
            {EXPENSE_CATEGORIES.filter(({ id }) => (expenseTotals.get(id) ?? 0) > 0).map((category) => (
              <div key={category.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2">
                <span><span aria-hidden="true" className="mr-2">{category.icon}</span>{category.label}</span>
                <strong>{formatMoney(expenseTotals.get(category.id) ?? 0)}</strong>
              </div>
            ))}
          </div>
        </section>
      )}
      {editing && (
        <MovementForm
          key={editing.id}
          products={products}
          positions={accounting.positions}
          initialType={editing.type}
          initialProductId={'productId' in editing ? editing.productId : ''}
          initialMovement={editing}
          onCancel={() => setEditing(null)}
          onSaved={() => setEditing(null)}
          onSubmit={(movement) => onUpdate(editing.id, movement)}
        />
      )}
      {purchasing ? (
        <PurchaseForm products={products} onSubmit={onAddPurchase} onClose={() => setPurchasing(false)} />
      ) : (
        <div>
          <button type="button" onClick={() => setPurchasing(true)} className={secondaryButton}>
            Cargar compra con varios productos
          </button>
        </div>
      )}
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
                      <td className={tdClass}>
                        {movement.type === 'expense' && (
                          <span aria-hidden="true" className="mr-1">{expenseCategory(movement.expenseCategory).icon}</span>
                        )}
                        {MOVEMENT_LABELS[movement.type]}
                      </td>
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
                          <div className="flex gap-2">
                            <button type="button" onClick={() => setEditing(movement)} className={`${secondaryButton} !px-3`}>Editar</button>
                            <button type="button" onClick={() => handleDelete(movement.id)} className={`${secondaryButton} !px-3`}>Eliminar</button>
                          </div>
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
