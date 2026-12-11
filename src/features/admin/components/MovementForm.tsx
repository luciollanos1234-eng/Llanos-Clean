import { useState, type FormEvent } from 'react';
import { todayISO } from '@/lib/format';
import { finalPrice } from '@/lib/pricing';
import type { Product } from '@/types';
import { MOVEMENT_LABELS, MOVEMENT_TYPES } from '../constants';
import type { StockPosition } from '../lib/accounting';
import type { Movement, MovementType, NewMovement } from '../types';
import { EXPENSE_CATEGORIES } from '../expenseCategories';
import { cardClass, inputClass, labelClass, primaryButton } from '../ui';

interface MovementFormProps {
  products: Product[];
  positions: Map<string, StockPosition>;
  initialType: MovementType;
  initialProductId: string;
  initialMovement?: Movement;
  onCancel?: () => void;
  onSaved?: () => void;
  /** Devuelve un mensaje de error del servidor, o null si se guardó. */
  onSubmit: (movement: NewMovement) => Promise<string | null>;
}

const toNumber = (value: string): number => Number(value.replace(',', '.'));

export function MovementForm({
  products,
  positions,
  initialType,
  initialProductId,
  initialMovement,
  onCancel,
  onSaved,
  onSubmit,
}: MovementFormProps) {
  const defaultPrice = (productId: string): string => {
    const product = products.find((p) => p.id === productId);
    return product ? String(Math.round(finalPrice(product))) : '';
  };

  const firstProductId = initialProductId || products[0]?.id || '';
  const [type, setType] = useState<MovementType>(initialMovement?.type ?? initialType);
  const [date, setDate] = useState(initialMovement?.date ?? todayISO());
  const [productId, setProductId] = useState(
    initialMovement && 'productId' in initialMovement ? initialMovement.productId : firstProductId,
  );
  const [quantity, setQuantity] = useState(String(initialMovement && 'quantity' in initialMovement ? initialMovement.quantity : 1));
  const [unitCost, setUnitCost] = useState(String(initialMovement?.type === 'purchase' ? initialMovement.unitCost : ''));
  const [unitPrice, setUnitPrice] = useState(
    String(initialMovement?.type === 'sale' ? initialMovement.unitPrice : initialType === 'sale' ? defaultPrice(firstProductId) : ''),
  );
  const [amount, setAmount] = useState(String(initialMovement && 'amount' in initialMovement ? initialMovement.amount : ''));
  const [expenseCategory, setExpenseCategory] = useState<(typeof EXPENSE_CATEGORIES)[number]['id']>(
    initialMovement?.type === 'expense' ? initialMovement.expenseCategory ?? 'other' : 'other',
  );
  const [note, setNote] = useState(initialMovement?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const needsProduct = type === 'purchase' || type === 'sale' || type === 'loss';
  const needsNote = type === 'loss' || type === 'expense';
  const currentStock = positions.get(productId)?.stock ?? 0;

  const changeType = (next: MovementType) => {
    setType(next);
    setSaved(false);
    setError(null);
    if (next === 'sale') setUnitPrice(defaultPrice(productId));
  };

  const changeProduct = (next: string) => {
    setProductId(next);
    setSaved(false);
    if (type === 'sale') setUnitPrice(defaultPrice(next));
  };

  /** Arma el movimiento o devuelve el texto del primer error de validación. */
  const buildMovement = (): NewMovement | string => {
    if (!date) return 'Elegí una fecha.';
    if (needsNote && !note.trim()) {
      return type === 'loss' ? 'Indicá el motivo de la merma.' : 'Describí el gasto.';
    }
    const base = { date, note: note.trim() };

    if (type === 'expense' || type === 'contribution') {
      const value = toNumber(amount);
      if (!(value > 0)) return 'Ingresá un importe mayor a 0.';
      return type === 'expense'
        ? { ...base, type, amount: value, expenseCategory }
        : { ...base, type, amount: value };
    }

    const qty = toNumber(quantity);
    if (!productId) return 'Elegí un producto.';
    if (!Number.isInteger(qty) || qty <= 0) return 'La cantidad debe ser un número entero mayor a 0.';

    if (type === 'purchase') {
      const cost = toNumber(unitCost);
      if (!(cost > 0)) return 'Ingresá el costo unitario de compra.';
      return { ...base, type, productId, quantity: qty, unitCost: cost };
    }

    if (qty > currentStock) return `Stock insuficiente: hay ${currentStock} unidades.`;

    if (type === 'sale') {
      const price = toNumber(unitPrice);
      if (!(price > 0)) return 'Ingresá el precio de venta unitario.';
      return { ...base, type, productId, quantity: qty, unitPrice: price };
    }
    return { ...base, type: 'loss', productId, quantity: qty };
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);

    const built = buildMovement();
    if (typeof built === 'string') {
      setError(built);
      return;
    }

    setBusy(true);
    const failure = await onSubmit(built);
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }

    setError(null);
    setSaved(true);
    onSaved?.();
    setQuantity('1');
    setUnitCost('');
    setAmount('');
    setNote('');
  };

  return (
    <form onSubmit={handleSubmit} className={`${cardClass} flex flex-col gap-4`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">
          {initialMovement ? 'Editar movimiento' : 'Registrar movimiento manual'}
        </h2>
        {onCancel && <button type="button" onClick={onCancel} className="text-sm font-semibold text-muted underline">Cancelar</button>}
      </div>
      <p className="-mt-2 text-sm text-muted">
        Para compras de stock, ventas de mostrador, mermas y gastos. Las ventas de la tienda se concretan desde Pedidos.
      </p>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="mv-type" className={labelClass}>Tipo</label>
          <select id="mv-type" value={type} onChange={(e) => changeType(e.target.value as MovementType)} className={inputClass}>
            {MOVEMENT_TYPES.map((t) => (
              <option key={t} value={t}>{MOVEMENT_LABELS[t]}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="mv-date" className={labelClass}>Fecha</label>
          <input id="mv-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </div>

        {needsProduct && (
          <>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="mv-product" className={labelClass}>Producto</label>
              <select id="mv-product" value={productId} onChange={(e) => changeProduct(e.target.value)} className={inputClass}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {p.model} · {p.size}</option>
                ))}
              </select>
              {type !== 'purchase' && <span className="text-xs text-muted">En stock: {currentStock} unidades</span>}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="mv-qty" className={labelClass}>Cantidad</label>
              <input id="mv-qty" type="number" min={1} step={1} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass} />
            </div>
          </>
        )}

        {type === 'purchase' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="mv-cost" className={labelClass}>Costo unitario ($)</label>
            <input id="mv-cost" type="number" min={0} step="any" inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={inputClass} />
          </div>
        )}

        {type === 'sale' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="mv-price" className={labelClass}>Precio de venta unitario ($)</label>
            <input id="mv-price" type="number" min={0} step="any" inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} className={inputClass} />
          </div>
        )}

        {(type === 'expense' || type === 'contribution') && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="mv-amount" className={labelClass}>Importe ($)</label>
              <input id="mv-amount" type="number" min={0} step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
            </div>
            {type === 'expense' && (
              <div className="flex flex-col gap-1">
                <label htmlFor="mv-expense-category" className={labelClass}>Categoría del gasto</label>
                <select
                  id="mv-expense-category"
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value as typeof expenseCategory)}
                  className={inputClass}
                >
                  {EXPENSE_CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>{category.icon} {category.label}</option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        <div className="flex flex-col gap-1 sm:col-span-2">
          <label htmlFor="mv-note" className={labelClass}>
            {type === 'loss' ? 'Motivo' : type === 'expense' ? 'Descripción' : 'Nota (opcional)'}
          </label>
          <input id="mv-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </div>
      </div>

      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      {saved && <p role="status" className="text-sm font-medium text-wa">Movimiento guardado.</p>}

      <div>
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Guardando…' : 'Guardar movimiento'}
        </button>
      </div>
    </form>
  );
}
