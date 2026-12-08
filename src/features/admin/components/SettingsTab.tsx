import { useState, type FormEvent } from 'react';
import type { Product } from '@/types';
import type { Accounting } from '../lib/accounting';
import { downloadFile, ledgerToCsv } from '../lib/export';
import type { AdminSnapshot } from '../types';
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from '../ui';

interface SettingsTabProps {
  data: AdminSnapshot;
  products: Product[];
  accounting: Accounting;
  onSetInvestment: (amount: number, date: string) => Promise<string | null>;
}

interface Message {
  ok: boolean;
  text: string;
}

export function SettingsTab({ data, products, accounting, onSetInvestment }: SettingsTabProps) {
  const [amount, setAmount] = useState(String(data.settings.initialInvestment || ''));
  const [date, setDate] = useState(data.settings.investmentDate);
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);

  const saveInvestment = async (event: FormEvent) => {
    event.preventDefault();
    const value = Number(amount.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) {
      setMessage({ ok: false, text: 'Ingresá un monto válido (0 o mayor).' });
      return;
    }
    if (!date) {
      setMessage({ ok: false, text: 'Elegí la fecha de la inversión.' });
      return;
    }
    setBusy(true);
    const failure = await onSetInvestment(value, date);
    setBusy(false);
    setMessage(failure ? { ok: false, text: failure } : { ok: true, text: 'Inversión inicial guardada.' });
  };

  const exportJson = () =>
    downloadFile(`respaldo-catalogo-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');

  const exportCsv = () =>
    downloadFile(
      'movimientos.csv',
      ledgerToCsv(accounting.ledger, new Map(products.map((p) => [p.id, p]))),
      'text/csv;charset=utf-8',
    );

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
      <form onSubmit={saveInvestment} className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="font-display text-xl font-semibold">Inversión inicial</h2>
        <p className="text-sm text-muted">
          Es el capital con el que arrancó el negocio. Todos los resultados se comparan contra este monto.
        </p>
        <label htmlFor="inv-amount" className={labelClass}>Monto invertido ($)</label>
        <input id="inv-amount" type="number" min={0} step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        <label htmlFor="inv-date" className={labelClass}>Fecha</label>
        <input id="inv-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        {message && (
          <p role={message.ok ? 'status' : 'alert'} className={`text-sm font-medium ${message.ok ? 'text-wa' : 'text-danger'}`}>
            {message.text}
          </p>
        )}
        <div>
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Guardando…' : 'Guardar inversión'}
          </button>
        </div>
      </form>

      <section className={`${cardClass} flex flex-col gap-3`} aria-label="Datos y acceso">
        <h2 className="font-display text-xl font-semibold">Datos y acceso</h2>
        <p className="text-sm text-muted">
          Pedidos, stock y configuración se guardan en <code>DATA_FILE</code>; el catálogo editable, en{' '}
          <code>PRODUCTS_FILE</code>. Descargá un respaldo desde acá para guardar ambos junto con sus datos actuales.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={exportJson} className={secondaryButton}>Descargar respaldo (JSON)</button>
          <button type="button" onClick={exportCsv} className={secondaryButton}>Exportar movimientos (CSV)</button>
        </div>
        <hr className="border-line" />
        <p className="text-sm text-muted">
          El usuario y la contraseña de administrador se cambian en el archivo <code>.env</code> del servidor
          (<code>ADMIN_USER</code> y <code>ADMIN_PASSWORD</code>) y reiniciando la API.
        </p>
      </section>
    </div>
  );
}
