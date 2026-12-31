import { useRef, useState, type FormEvent } from 'react';
import { formatMoney, todayISO } from '@/lib/format';
import type { Product } from '@/types';
import type { PurchaseBatch } from '../types';
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from '../ui';

interface PurchaseFormProps {
  products: Product[];
  onSubmit: (purchase: PurchaseBatch) => Promise<string | null>;
  onClose: () => void;
}

interface Row {
  key: number;
  productId: string;
  quantity: string;
  unitCost: string;
}

const toNumber = (value: string): number => Number(value.replace(',', '.'));

/** Compra de stock con varios productos: se guarda toda junta o no se guarda nada. */
export function PurchaseForm({ products, onSubmit, onClose }: PurchaseFormProps) {
  const nextKey = useRef(1);
  const emptyRow = (): Row => ({ key: nextKey.current++, productId: '', quantity: '1', unitCost: '' });
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<Row[]>(() => [emptyRow()]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const change = (key: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const total = rows.reduce((sum, row) => sum + (toNumber(row.quantity) * toNumber(row.unitCost) || 0), 0);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!date) return setError('Elegí una fecha.');
    const items: PurchaseBatch['items'] = [];
    for (const [index, row] of rows.entries()) {
      const quantity = toNumber(row.quantity);
      const unitCost = toNumber(row.unitCost);
      if (!row.productId) return setError(`Producto ${index + 1}: elegí cuál es.`);
      if (!Number.isInteger(quantity) || quantity <= 0) return setError(`Producto ${index + 1}: la cantidad debe ser un número entero mayor a 0.`);
      if (!(unitCost > 0)) return setError(`Producto ${index + 1}: ingresá el costo unitario.`);
      items.push({ productId: row.productId, quantity, unitCost });
    }
    setBusy(true);
    const failure = await onSubmit({ date, note: note.trim(), items });
    setBusy(false);
    if (failure) setError(failure);
    else onClose();
  };

  return (
    <form onSubmit={handleSubmit} className={`${cardClass} flex flex-col gap-4`}>
      <h2 className="font-display text-xl font-semibold">Compra con varios productos</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="purchase-date" className={labelClass}>Fecha</label>
          <input id="purchase-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="purchase-note" className={labelClass}>Proveedor o nota (opcional)</label>
          <input id="purchase-note" type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        {rows.map((row, index) => (
          <li key={row.key} className="grid grid-cols-2 items-end gap-3 rounded-xl border border-line p-3 md:grid-cols-[minmax(0,1fr)_110px_150px_auto]">
            <div className="col-span-2 flex min-w-0 flex-col gap-1 md:col-span-1">
              <label htmlFor={`purchase-product-${row.key}`} className={labelClass}>Producto {index + 1}</label>
              <select id={`purchase-product-${row.key}`} value={row.productId} onChange={(e) => change(row.key, { productId: e.target.value })} className={inputClass}>
                <option value="" disabled>Elegí un producto</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {p.model} · {p.size}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`purchase-qty-${row.key}`} className={labelClass}>Cantidad</label>
              <input id={`purchase-qty-${row.key}`} type="number" min={1} step={1} inputMode="numeric" value={row.quantity} onChange={(e) => change(row.key, { quantity: e.target.value })} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`purchase-cost-${row.key}`} className={labelClass}>Costo unitario ($)</label>
              <input id={`purchase-cost-${row.key}`} type="number" min={0} step="any" inputMode="decimal" value={row.unitCost} onChange={(e) => change(row.key, { unitCost: e.target.value })} className={inputClass} />
            </div>
            {rows.length > 1 && (
              <button type="button" onClick={() => setRows((prev) => prev.filter((item) => item.key !== row.key))} aria-label={`Quitar producto ${index + 1}`} className="col-span-2 min-h-11 px-3 text-sm font-semibold text-danger underline md:col-span-1">
                Quitar
              </button>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" disabled={rows.length >= 100} onClick={() => setRows((prev) => [...prev, emptyRow()])} className={secondaryButton}>+ Agregar otro producto</button>
        <span className="font-display text-lg font-bold">Total: {formatMoney(total)}</span>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>{busy ? 'Guardando…' : 'Guardar compra'}</button>
        <button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Cancelar</button>
      </div>
    </form>
  );
}
