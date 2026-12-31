import { useEffect, useState, type FormEvent } from 'react';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import type { ShippingSettings, StoreProfile } from '@/types';
import type { Product } from '@/types';
import type { Accounting } from '../lib/accounting';
import { downloadFile, ledgerToCsv } from '../lib/export';
import type { SettingsPatch } from '../lib/api';
import type { AdminSnapshot } from '../types';
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from '../ui';
import { ProvinceContactsField } from './ProvinceContactsField';
import { MediaField } from './MediaField';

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
  const [logoUploading, setLogoUploading] = useState(false);
  const [storeDirty, setStoreDirty] = useState(false);
  const [shippingDirty, setShippingDirty] = useState(false);
  const [saveMessage, setSaveMessage] = useState<Message | null>(null);
  const [configurationBusy, setConfigurationBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState<Message | null>(null);

  useEffect(() => {
    if (!storeDirty) setStore(data.settings.store);
    if (!shippingDirty) setShipping(data.settings.shipping);
  }, [data.settings.store, data.settings.shipping, storeDirty, shippingDirty]);

  const dirty = storeDirty || shippingDirty;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const updateStore = <K extends keyof StoreProfile,>(field: K, value: StoreProfile[K]) => {
    setStore((current) => ({ ...current, [field]: value }));
    setStoreDirty(true);
    setSaveMessage(null);
  };

  const updateShipping = <K extends keyof ShippingSettings,>(field: K, value: ShippingSettings[K]) => {
    setShipping((current) => ({ ...current, [field]: value }));
    setShippingDirty(true);
    setSaveMessage(null);
  };

  const saveInvestment = async (event: FormEvent) => {
    event.preventDefault();
    const value = Number(amount.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) {
      setMessage({ ok: false, text: 'Ingresá un monto válido (0 o mayor).' });
      return;
    }
    if (!date) {
      setMessage({ ok: false, text: 'Elegí la fecha del capital inicial.' });
      return;
    }
    setBusy(true);
    const failure = await onSetInvestment(value, date);
    setBusy(false);
    setMessage(failure ? { ok: false, text: failure } : { ok: true, text: 'Capital inicial guardado.' });
  };

  /** Un solo botón guarda todo lo que cambió: así no queda nada editado sin guardar. */
  const saveConfiguration = async (event: FormEvent) => {
    event.preventDefault();
    if (!dirty) return;
    setConfigurationBusy(true);
    const failure = await onUpdateSettings({
      ...(storeDirty ? { store } : {}),
      ...(shippingDirty ? { shipping } : {}),
    });
    setConfigurationBusy(false);
    setSaveMessage(failure ? { ok: false, text: `No se guardó: ${failure}` } : { ok: true, text: 'Cambios guardados. Ya se ven en la tienda.' });
    if (!failure) {
      setStoreDirty(false);
      setShippingDirty(false);
      await refreshPublicSettings();
    }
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
        setStoreDirty(false);
        setShippingDirty(false);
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
      <form autoComplete="off" onSubmit={(event) => void saveConfiguration(event)}>
      <fieldset disabled={configurationBusy} className="grid min-w-0 grid-cols-1 gap-6">
      <section aria-label="Datos y textos de la tienda" className={`${cardClass} flex flex-col gap-4`}>
        <div>
          <h2 className="font-display text-xl font-semibold">Datos y textos de la tienda</h2>
          <p className="mt-1 text-sm text-muted">Estos datos se muestran en la tienda pública y en el checkout.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Nombre del negocio
            <input value={store.name} maxLength={80} onChange={(e) => updateStore('name', e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Descripción breve
            <input value={store.tagline} maxLength={120} onChange={(e) => updateStore('tagline', e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            WhatsApp del negocio (con código de país)
            <input value={store.whatsappNumber} maxLength={30} inputMode="tel" onChange={(e) => updateStore('whatsappNumber', e.target.value)} className={inputClass} placeholder="54911..." />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Número visible
            <input value={store.whatsappDisplay} maxLength={40} onChange={(e) => updateStore('whatsappDisplay', e.target.value)} className={inputClass} placeholder="+54 ..." />
          </label>
          <ProvinceContactsField value={store.provinceContacts} onChange={(value) => updateStore('provinceContacts', value)} />
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Email
            <input type="email" value={store.email} maxLength={120} onChange={(e) => updateStore('email', e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Horarios de atención
            <input value={store.hours} maxLength={160} onChange={(e) => updateStore('hours', e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Dirección del local
            <input value={store.address} maxLength={200} onChange={(e) => updateStore('address', e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Medios de pago
            <input value={store.paymentMethods} maxLength={240} onChange={(e) => updateStore('paymentMethods', e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">
            Título principal de portada
            <input value={store.heroTitle} maxLength={160} onChange={(e) => updateStore('heroTitle', e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">
            Texto de portada
            <textarea rows={3} value={store.heroSubtitle} maxLength={320} onChange={(e) => updateStore('heroSubtitle', e.target.value)} className={inputClass} />
          </label>
          <div className="md:col-span-2">
            <MediaField
              id="store-logo"
              kind="image"
              label="Logo"
              help="Elegí una imagen o pegá un link. Vacío usa el logo actual."
              value={store.logoUrl}
              onChange={(value) => updateStore('logoUrl', value)}
              onUploading={setLogoUploading}
            />
          </div>
        </div>
      </section>

      <section aria-label="Tarifas de envío" className={`${cardClass} flex flex-col gap-4`}>
        <div>
          <h2 className="font-display text-xl font-semibold">Tarifas de envío</h2>
          <p className="mt-1 text-sm text-muted">
            El importe depende de los kilómetros calculados para la dirección, sin límite de distancia. Desde el monto de envío gratis, no se cobra a ninguna distancia.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Cobrar desde (km)
            <input
              type="number"
              min={0}
              max={1000}
              step="any"
              value={shipping.chargeFromKm}
              onChange={(e) => updateShipping('chargeFromKm', Number(e.target.value))}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Precio por kilómetro ($)
            <input
              type="number"
              min={0}
              step="any"
              value={shipping.pricePerKm}
              onChange={(e) => updateShipping('pricePerKm', Number(e.target.value))}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">
            Envío gratis en compras desde ($)
            <input
              type="number"
              min={0}
              step="any"
              value={shipping.freeFromAmount || ''}
              onChange={(e) => updateShipping('freeFromAmount', Number(e.target.value))}
              placeholder="Vacío: sin envío gratis"
              className={inputClass}
            />
          </label>
        </div>
      </section>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3 pr-20 shadow-lg dark:bg-slate-900">
        <p
          role={saveMessage && !saveMessage.ok ? 'alert' : 'status'}
          className={`min-w-0 flex-1 basis-40 text-sm font-medium ${saveMessage ? (saveMessage.ok ? 'text-wa' : 'text-danger') : dirty ? 'text-strong' : 'text-muted'}`}
        >
          {saveMessage?.text ?? (dirty ? 'Tenés cambios sin guardar.' : 'No hay cambios para guardar.')}
        </p>
        <button type="submit" disabled={!dirty || configurationBusy || logoUploading} className={primaryButton}>
          {configurationBusy ? 'Guardando…' : logoUploading ? 'Esperando el archivo…' : 'Guardar cambios'}
        </button>
      </div>
      </fieldset>
      </form>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
      <form autoComplete="off" onSubmit={saveInvestment} className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="font-display text-xl font-semibold">Capital inicial</h2>
        <p className="text-sm text-muted">
          Es la plata con la que arrancó el negocio. Se usa para calcular el efectivo disponible; la inversión del
          Resumen sale de las compras de stock.
        </p>
        <label htmlFor="inv-amount" className={labelClass}>Monto ($)</label>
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
            {busy ? 'Guardando…' : 'Guardar capital'}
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
        <form autoComplete="off" onSubmit={(event) => void restoreBackup(event)} className="flex flex-col items-start gap-3 border-t border-line pt-4">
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
