import { useEffect, useState, type FormEvent } from 'react';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import type { ShippingSettings, StoreProfile } from '@/types';
import type { Product } from '@/types';
import type { Accounting } from '../lib/accounting';
import { downloadFile, ledgerToCsv } from '../lib/export';
import type { SettingsPatch } from '../lib/api';
import type { AdminSnapshot } from '../types';
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from '../ui';

interface SettingsTabProps {
  data: AdminSnapshot;
  products: Product[];
  accounting: Accounting;
  onSetInvestment: (amount: number, date: string) => Promise<string | null>;
  onUpdateSettings: (patch: SettingsPatch) => Promise<string | null>;
  onRestoreBackup: (backup: unknown) => Promise<string | null>;
}

interface Message {
  ok: boolean;
  text: string;
}

export function SettingsTab({
  data,
  products,
  accounting,
  onSetInvestment,
  onUpdateSettings,
  onRestoreBackup,
}: SettingsTabProps) {
  const { refresh: refreshPublicSettings } = useStoreSettings();
  const [amount, setAmount] = useState(String(data.settings.initialInvestment || ''));
  const [date, setDate] = useState(data.settings.investmentDate);
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [store, setStore] = useState<StoreProfile>(data.settings.store);
  const [shipping, setShipping] = useState<ShippingSettings>(data.settings.shipping);
  const [storeMessage, setStoreMessage] = useState<Message | null>(null);
  const [shippingMessage, setShippingMessage] = useState<Message | null>(null);
  const [configurationBusy, setConfigurationBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState<Message | null>(null);

  useEffect(() => {
    setStore(data.settings.store);
    setShipping(data.settings.shipping);
  }, [data.settings.store, data.settings.shipping]);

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

  const saveConfiguration = async (
    event: FormEvent,
    patch: SettingsPatch,
    setResult: (value: Message | null) => void,
    successText: string,
  ) => {
    event.preventDefault();
    setConfigurationBusy(true);
    const failure = await onUpdateSettings(patch);
    setConfigurationBusy(false);
    setResult(failure ? { ok: false, text: failure } : { ok: true, text: successText });
    if (!failure && patch.store) await refreshPublicSettings();
  };

  const updateTier = (index: number, field: 'upToKm' | 'price', value: number) => {
    setShipping((current) => ({
      ...current,
      tiers: current.tiers.map((tier, tierIndex) => tierIndex === index ? { ...tier, [field]: value } : tier),
    }));
  };

  const restoreBackup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (form.elements.namedItem('backup-file') as HTMLInputElement).files?.[0];
    if (!file) {
      setBackupMessage({ ok: false, text: 'Elegí un archivo de respaldo.' });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setBackupMessage({ ok: false, text: 'El archivo supera el límite de 4 MB.' });
      return;
    }
    if (!window.confirm('Esto reemplazará los productos, categorías, pedidos, movimientos y configuración actuales. ¿Continuar?')) {
      return;
    }
    setConfigurationBusy(true);
    setBackupMessage(null);
    try {
      const backup: unknown = JSON.parse(await file.text());
      const failure = await onRestoreBackup(backup);
      setBackupMessage(failure ? { ok: false, text: failure } : { ok: true, text: 'Respaldo restaurado correctamente.' });
      if (!failure) {
        form.reset();
        await refreshPublicSettings();
      }
    } catch (error) {
      setBackupMessage({
        ok: false,
        text: error instanceof Error ? `No se pudo leer el archivo: ${error.message}` : 'No se pudo leer el archivo de respaldo.',
      });
    } finally {
      setConfigurationBusy(false);
    }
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
    <div className="grid grid-cols-1 gap-6">
      <form
        onSubmit={(event) => void saveConfiguration(event, { store }, setStoreMessage, 'Datos de la tienda guardados.')}
        className={`${cardClass} flex flex-col gap-4`}
      >
        <div>
          <h2 className="font-display text-xl font-semibold">Datos y textos de la tienda</h2>
          <p className="mt-1 text-sm text-muted">Estos datos se muestran en la tienda pública y en el checkout.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Nombre del negocio
            <input value={store.name} maxLength={80} onChange={(e) => setStore({ ...store, name: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Descripción breve
            <input value={store.tagline} maxLength={120} onChange={(e) => setStore({ ...store, tagline: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            WhatsApp del negocio (con código de país)
            <input value={store.whatsappNumber} maxLength={30} inputMode="tel" onChange={(e) => setStore({ ...store, whatsappNumber: e.target.value })} className={inputClass} placeholder="54911..." />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Número visible
            <input value={store.whatsappDisplay} maxLength={40} onChange={(e) => setStore({ ...store, whatsappDisplay: e.target.value })} className={inputClass} placeholder="+54 ..." />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Email
            <input type="email" value={store.email} maxLength={120} onChange={(e) => setStore({ ...store, email: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Horarios de atención
            <input value={store.hours} maxLength={160} onChange={(e) => setStore({ ...store, hours: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Dirección del local
            <input value={store.address} maxLength={200} onChange={(e) => setStore({ ...store, address: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Medios de pago
            <input value={store.paymentMethods} maxLength={240} onChange={(e) => setStore({ ...store, paymentMethods: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">
            Título principal de portada
            <input value={store.heroTitle} maxLength={160} onChange={(e) => setStore({ ...store, heroTitle: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">
            Texto de portada
            <textarea rows={3} value={store.heroSubtitle} maxLength={320} onChange={(e) => setStore({ ...store, heroSubtitle: e.target.value })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">
            Logo (ruta local como /productos/logo.png o URL https; vacío usa el logo actual)
            <input value={store.logoUrl} maxLength={500} onChange={(e) => setStore({ ...store, logoUrl: e.target.value })} className={inputClass} placeholder="https://... o /productos/logo.png" />
          </label>
        </div>
        {storeMessage && <p role={storeMessage.ok ? 'status' : 'alert'} className={`text-sm font-medium ${storeMessage.ok ? 'text-wa' : 'text-danger'}`}>{storeMessage.text}</p>}
        <div>
          <button type="submit" disabled={configurationBusy} className={primaryButton}>
            {configurationBusy ? 'Guardando…' : 'Guardar datos de tienda'}
          </button>
        </div>
      </form>

      <form
        onSubmit={(event) => void saveConfiguration(event, { shipping }, setShippingMessage, 'Tarifas de envío guardadas.')}
        className={`${cardClass} flex flex-col gap-4`}
      >
        <div>
          <h2 className="font-display text-xl font-semibold">Tarifas y zona de envío</h2>
          <p className="mt-1 text-sm text-muted">Los tramos se aplican por distancia de calle. Si no cargás tramos, el envío queda a coordinar.</p>
        </div>
        <div className="flex flex-col gap-3">
          {shipping.tiers.map((tier, index) => (
            <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Hasta (km)
                <input type="number" min={0.1} step="any" value={tier.upToKm} onChange={(e) => updateTier(index, 'upToKm', Number(e.target.value))} className={inputClass} />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Precio ($)
                <input type="number" min={0} step="any" value={tier.price} onChange={(e) => updateTier(index, 'price', Number(e.target.value))} className={inputClass} />
              </label>
              <button type="button" onClick={() => setShipping((current) => ({ ...current, tiers: current.tiers.filter((_, tierIndex) => tierIndex !== index) }))} className={secondaryButton}>Quitar</button>
            </div>
          ))}
          <button type="button" onClick={() => setShipping((current) => ({ ...current, tiers: [...current.tiers, { upToKm: (current.tiers.at(-1)?.upToKm ?? 0) + 5, price: 0 }] }))} className={`${secondaryButton} self-start`}>
            Agregar tramo
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Distancia máxima de reparto (km)
            <input type="number" min={0.1} max={1000} step="any" value={shipping.maxShippingKm} onChange={(e) => setShipping({ ...shipping, maxShippingKm: Number(e.target.value) })} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Envío gratis desde ($; vacío = desactivado)
            <input type="number" min={0} step="any" value={shipping.freeShippingFrom ?? ''} onChange={(e) => setShipping({ ...shipping, freeShippingFrom: e.target.value === '' ? null : Number(e.target.value) })} className={inputClass} />
          </label>
        </div>
        {shippingMessage && <p role={shippingMessage.ok ? 'status' : 'alert'} className={`text-sm font-medium ${shippingMessage.ok ? 'text-wa' : 'text-danger'}`}>{shippingMessage.text}</p>}
        <div>
          <button type="submit" disabled={configurationBusy} className={primaryButton}>
            {configurationBusy ? 'Guardando…' : 'Guardar tarifas'}
          </button>
        </div>
      </form>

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
        <form onSubmit={(event) => void restoreBackup(event)} className="flex flex-col items-start gap-3 border-t border-line pt-4">
          <label htmlFor="backup-file" className={labelClass}>Restaurar un respaldo JSON</label>
          <input id="backup-file" name="backup-file" type="file" accept="application/json,.json" className="max-w-full text-sm" />
          <p className="text-xs text-muted">La restauración reemplaza todos los datos actuales. Descargá un respaldo antes de continuar.</p>
          {backupMessage && <p role={backupMessage.ok ? 'status' : 'alert'} className={`text-sm font-medium ${backupMessage.ok ? 'text-wa' : 'text-danger'}`}>{backupMessage.text}</p>}
          <button type="submit" disabled={configurationBusy} className={secondaryButton}>
            {configurationBusy ? 'Restaurando…' : 'Restaurar respaldo'}
          </button>
        </form>
        <hr className="border-line" />
        <p className="text-sm text-muted">
          El usuario y la contraseña de administrador se configuran en las variables de entorno del servidor
          (<code>ADMIN_USER</code> y <code>ADMIN_PASSWORD_HASH</code>). Después de cambiarlas, redeployá la aplicación.
        </p>
      </section>
      </div>
    </div>
  );
}
