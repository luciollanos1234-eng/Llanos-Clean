import { useRef, useState } from 'react';
import { formatMoney } from '@/lib/format';
import { getCurrentLocation, PRECISE_METERS } from '@/lib/geolocation';
import { fetchShippingQuote, submitOrder, type ShippingQuote } from '@/lib/ordersApi';
import { feeText, shippingFee, type DeliveryInfo, type DeliveryMethod, type GeoPoint } from '@/lib/shipping';
import { forgetCustomer, loadCustomer, saveCustomer, saveLastOrder } from '@/lib/customerStorage';
import { buildOrderMessage, buildWhatsAppUrl, isValidPhone } from '@/lib/whatsapp';
import { contactFor, isProvince, PROVINCES } from '@/lib/provinces';
import type { CartLine, CustomerData } from '@/types';
import { LocationPicker } from './LocationPicker';
import { RouteSheetView } from './RouteSheetView';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';

interface CheckoutFormProps {
  lines: CartLine[];
  totalUnits: number;
  total: number;
  /** Se llama cuando el pedido quedó registrado en el servidor (para vaciar el carrito). */
  onOrderSent: () => void;
}

const EMPTY_CUSTOMER: CustomerData = { name: '', address: '', city: '', notes: '' };

const fieldClass =
  'rounded-[10px] border border-field bg-white px-3.5 text-[15px] text-ink dark:bg-slate-900';

export function CheckoutForm({ lines, totalUnits, total, onOrderSent }: CheckoutFormProps) {
  const { store: mainStore, shipping: shippingSettings, origin: mainOrigin, isSoldOut, stockLeft, refresh } = useStoreSettings();
  const [saved, setSaved] = useState(loadCustomer);
  const [customer, setCustomer] = useState<CustomerData>(() =>
    saved
      ? {
          ...EMPTY_CUSTOMER,
          address: saved.address,
          city: saved.city,
          ...(isProvince(saved.province) ? { province: saved.province } : {}),
        }
      : EMPTY_CUSTOMER,
  );
  const [firstName, setFirstName] = useState(saved?.firstName ?? '');
  const [lastName, setLastName] = useState(saved?.lastName ?? '');
  const [phone, setPhone] = useState(saved?.phone ?? '');
  /** El servidor rechazó el pedido: el mensaje se muestra como error. */
  const [rejected, setRejected] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [method, setMethod] = useState<DeliveryMethod>('shipping');
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  /** Ubicación del dispositivo poco precisa: se muestra en el mapa para confirmarla. */
  const [roughPoint, setRoughPoint] = useState<GeoPoint | null>(null);
  /** Número del último cálculo pedido: descarta respuestas viejas si la dirección cambió. */
  const quoteRequest = useRef(0);

  const update = (field: keyof CustomerData) => (value: string) => {
    setCustomer((prev) => ({ ...prev, [field]: value }));
    // Si el cliente marcó el punto en el mapa, retocar el texto no cambia la distancia. La provincia sí: cambia el local.
    if (field === 'province' || ((field === 'address' || field === 'city') && !quote?.pinned)) {
      quoteRequest.current += 1;
      setQuote(null);
      setQuoting(false);
    }
  };

  /** Sin provincias cargadas no hace falta preguntarla: todo lo atiende el local principal. */
  const asksProvince = mainStore.provinceContacts.length > 0;
  const province = asksProvince ? customer.province : undefined;
  const contact = contactFor(mainStore.provinceContacts, province);
  const whatsappNumber = contact?.whatsappNumber || mainStore.whatsappNumber;
  const localPoint = contact?.local?.point ?? undefined;
  const origin = localPoint ?? mainOrigin;
  const store = contact?.local ? { ...mainStore, address: contact.local.address } : mainStore;

  const shipping = method === 'shipping';
  const quoteKm = quote?.status === 'ok' ? (quote.km ?? null) : null;
  const delivery: DeliveryInfo = shipping
    ? {
        method,
        km: quoteKm,
        fee: shippingFee(quoteKm, shippingSettings, total),
        resolvedAddress: quote?.status === 'ok' ? quote.label : undefined,
        routeUrl: quote?.status === 'ok' ? quote.route?.routeUrl : undefined,
      }
    : { method, km: null, fee: 0 };

  const calculate = async (point?: GeoPoint) => {
    if (!point && !customer.address.trim()) {
      setTried(true);
      return;
    }
    const request = (quoteRequest.current += 1);
    setQuoting(true);
    const result = await fetchShippingQuote(
      point
        ? { point, origin: localPoint }
        : { address: customer.address.trim(), city: customer.city.trim(), province, origin: localPoint },
    );
    if (request !== quoteRequest.current) return;
    setQuote(result);
    setQuoting(false);
    // Si no se encontró, el mapa se abre solo para que pueda marcar su casa.
    setPickerOpen(result.status === 'not_found');
    setRoughPoint(null);
    setLocationNotice(null);
    // Con el punto marcado se completa la calle más cercana, si el cliente no escribió nada.
    const { nearest } = result;
    if (point && nearest) {
      setCustomer((prev) => (prev.address.trim() ? prev : { ...prev, address: nearest.address, city: nearest.city }));
    }
  };

  const locateCustomer = async () => {
    setLocating(true);
    setLocationNotice(null);
    const location = await getCurrentLocation();
    setLocating(false);
    if (!location.ok) {
      setLocationNotice(location.message);
      setPickerOpen(true);
      return;
    }
    if (location.accuracy > PRECISE_METERS) {
      setRoughPoint(location.point);
      setPickerOpen(true);
      setLocationNotice('Tu ubicación es aproximada: ajustá el marcador rojo sobre tu casa y confirmala.');
      return;
    }
    await calculate(location.point);
  };

  const missing: string[] = [];
  if (lines.length === 0) missing.push('agregá al menos un producto');
  if (lines.some((line) => isSoldOut(line.product.id))) missing.push('quitá los productos sin stock');
  else if (lines.some((line) => line.quantity > (stockLeft.get(line.product.id) ?? Infinity))) {
    missing.push('bajá las cantidades que superan el stock');
  }
  if (!firstName.trim()) missing.push('tu nombre');
  if (!lastName.trim()) missing.push('tu apellido');
  if (!phone.trim()) missing.push('tu celular');
  else if (!isValidPhone(phone)) missing.push('un celular válido (característica y número, sin 0 ni 15)');
  if (asksProvince && !province) missing.push('tu provincia');
  if (shipping && !customer.address.trim()) missing.push('la dirección de envío');
  const ready = missing.length === 0;

  const handleSend = async () => {
    if (!ready) {
      setTried(true);
      return;
    }

    setBusy(true);
    setNotice(null);
    setRejected(false);

    // La ventana se abre ya, dentro del clic, para que el navegador no la bloquee al volver del servidor.
    const popup = window.open('', '_blank');
    if (popup) popup.opener = null;

    const checkoutCustomer = {
      ...customer,
      province,
      name: `${firstName.trim()} ${lastName.trim()}`.trim(),
      phone: phone.trim(),
    };
    const submitted = await submitOrder(
      checkoutCustomer,
      lines,
      method,
      shipping && quote?.status === 'ok'
        ? { token: quote.token, point: quote.pinned ? quote.point : undefined }
        : undefined,
    );
    if (submitted.rejected) {
      popup?.close();
      setBusy(false);
      setRejected(true);
      setNotice(submitted.rejected);
      // Trae el stock actualizado para que el carrito marque qué hay que corregir.
      void refresh();
      return;
    }
    // Se guarda antes de abrir WhatsApp: en el celular puede reemplazar esta página.
    saveCustomer({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      address: customer.address.trim(),
      city: customer.city.trim(),
      province: province ?? '',
    });
    saveLastOrder(lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })));
    const orderNumber = submitted.number;
    // Se usa lo que confirmó el servidor (km y precio recalculados allá).
    const finalDelivery = submitted.delivery ?? delivery;
    const message = buildOrderMessage({
      customer: checkoutCustomer,
      lines,
      totalUnits,
      total,
      orderNumber,
      delivery: finalDelivery,
      store,
      storeUrl: window.location.origin,
    });
    const url = buildWhatsAppUrl(whatsappNumber, message);

    if (popup) popup.location.href = url;
    else window.location.assign(url);

    setBusy(false);
    if (orderNumber !== null) {
      setNotice(`Pedido N° ${orderNumber} registrado. Enviá el mensaje en WhatsApp para confirmarlo con la tienda.`);
      onOrderSent();
    } else {
      setNotice('Se abrió WhatsApp con tu pedido, pero no pudimos registrarlo en el sistema. Enviá el mensaje igual.');
    }
  };

  let hint: string;
  if (notice && !(rejected && !ready)) {
    hint = notice;
  } else if (!ready) {
    hint = `${tried ? 'Falta completar' : 'Para enviar el pedido'}: ${missing.join(', ')}.`;
  } else if (!whatsappNumber) {
    hint =
      'Al tocar el botón se registra el pedido y se abre WhatsApp. Configurá el número de la tienda en VITE_WHATSAPP_NUMBER (.env).';
  } else {
    hint = 'Se registra tu pedido y se abre WhatsApp con el detalle, la entrega y el total a cobrar.';
  }

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-[14px] bg-surface p-3 sm:p-5"
    >
      <h3 className="font-display text-xl font-semibold">Entrega</h3>

      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Forma de entrega</legend>
        {(
          [
            ['shipping', 'Envío a domicilio'],
            ['pickup', 'Retiro en el local'],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] border px-3 text-center text-sm font-semibold ${
              method === value ? 'border-brand bg-brand-soft text-brand-dark dark:text-teal-200' : 'border-field'
            }`}
          >
            <input
              type="radio"
              name="delivery-method"
              value={value}
              checked={method === value}
              onChange={() => setMethod(value)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </fieldset>

      {!shipping && (
        <p className="rounded-[10px] bg-white p-3 text-sm dark:bg-slate-900">
          Retirás en <strong>{store.address}</strong>. {store.hours}.
        </p>
      )}

      {saved && (
        <p className="text-[13px] text-muted">
          Completamos tus datos de la última compra.{' '}
          <button
            type="button"
            onClick={() => {
              forgetCustomer();
              setSaved(null);
              setFirstName('');
              setLastName('');
              setPhone('');
              setCustomer((prev) => ({ ...EMPTY_CUSTOMER, notes: prev.notes }));
              quoteRequest.current += 1;
              setQuote(null);
              setQuoting(false);
            }}
            className="min-h-11 font-semibold underline"
          >
            Borrarlos de este dispositivo
          </button>
        </p>
      )}

      <label htmlFor="customer-first-name" className="text-sm font-semibold">
        Nombre
      </label>
      <input
        id="customer-first-name"
        type="text"
        autoComplete="given-name"
        value={firstName}
        onChange={(event) => setFirstName(event.target.value)}
        className={`h-12 ${fieldClass}`}
      />

      <label htmlFor="customer-last-name" className="text-sm font-semibold">
        Apellido
      </label>
      <input
        id="customer-last-name"
        type="text"
        autoComplete="family-name"
        value={lastName}
        onChange={(event) => setLastName(event.target.value)}
        className={`h-12 ${fieldClass}`}
      />

      <label htmlFor="customer-phone" className="text-sm font-semibold">
        Celular (con característica, sin 0 ni 15)
      </label>
      <input
        id="customer-phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={30}
        placeholder="381 555 1234"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        className={`h-12 ${fieldClass}`}
      />

      {asksProvince && (
        <>
          <label htmlFor="customer-province" className="text-sm font-semibold">
            Provincia
          </label>
          <select
            id="customer-province"
            autoComplete="address-level1"
            value={province ?? ''}
            onChange={(event) => update('province')(event.target.value)}
            aria-describedby={province ? 'customer-province-help' : undefined}
            className={`h-12 w-full ${fieldClass}`}
          >
            <option value="" disabled>
              Elegí tu provincia
            </option>
            {PROVINCES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          {province && whatsappNumber && (
            <p id="customer-province-help" className="text-[13px] text-muted">
              Tu pedido se envía al WhatsApp +{whatsappNumber}
              {contact?.local ? ` y lo prepara el local de ${contact.local.address}` : ''}.
            </p>
          )}
        </>
      )}

      {shipping && (
        <>
          <button
            type="button"
            onClick={() => void locateCustomer()}
            disabled={locating || quoting}
            className="min-h-11 rounded-[10px] bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-dark disabled:bg-wa-off"
          >
            {locating ? 'Buscando tu ubicación…' : 'Usar mi ubicación actual'}
          </button>
          {locationNotice && <p role="status" className="text-sm font-medium">{locationNotice}</p>}

          <label htmlFor="customer-address" className="text-sm font-semibold">
            Dirección de envío (calle, número, piso)
          </label>
          <input
            id="customer-address"
            type="text"
            autoComplete="street-address"
            value={customer.address}
            onChange={(event) => update('address')(event.target.value)}
            className={`h-12 ${fieldClass}`}
          />

          <label htmlFor="customer-city" className="text-sm font-semibold">
            Localidad (opcional)
          </label>
          <input
            id="customer-city"
            type="text"
            autoComplete="address-level2"
            value={customer.city}
            onChange={(event) => update('city')(event.target.value)}
            className={`h-12 ${fieldClass}`}
          />

          <button
            type="button"
            onClick={() => void calculate()}
            disabled={quoting}
            className="min-h-11 rounded-[10px] border border-brand px-3 text-sm font-semibold text-brand-dark hover:bg-brand-soft dark:text-teal-200"
          >
            {quoting ? 'Calculando…' : 'Calcular envío'}
          </button>
          {!pickerOpen && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="min-h-11 rounded-[10px] border border-field px-3 text-sm font-semibold hover:bg-brand-soft"
            >
              {quote?.status === 'ok' ? 'Corregir la ubicación en el mapa' : 'Marcar mi casa en el mapa'}
            </button>
          )}
          {quote && (
            <p role="status" className="rounded-[10px] bg-white p-3 text-sm dark:bg-slate-900">
              {quote.status === 'ok' && (
                <>
                  Ubicación detectada: <strong>{quote.label}</strong>. Distancia: <strong>{quote.km} km</strong>.{' '}
                  {feeText(delivery)}.
                  {quote.approximate &&
                    ' Encontramos la calle pero no la altura exacta: corregí la ubicación en el mapa para un precio justo.'}
                  {quote.pinned && ' Completá arriba la dirección con número, piso o una referencia para el repartidor.'}
                </>
              )}
              {quote.status === 'not_found' && 'No encontramos esa dirección. Marcá tu casa en el mapa y calculamos el envío.'}
              {quote.status === 'unavailable' &&
                (delivery.fee === 0
                  ? 'No pudimos calcular la distancia ahora, pero tu envío es gratis.'
                  : 'No pudimos calcular la distancia ahora. El envío se coordina por WhatsApp.')}
            </p>
          )}
          {pickerOpen && (
            <LocationPicker
              key={roughPoint ? `${roughPoint.lat},${roughPoint.lon}` : `mapa-${province ?? ''}`}
              origin={origin}
              initial={roughPoint ?? quote?.point ?? null}
              busy={quoting}
              onConfirm={(point) => void calculate(point)}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </>
      )}

      <label htmlFor="customer-notes" className="text-sm font-semibold">
        Notas (opcional)
      </label>
      <textarea
        id="customer-notes"
        rows={2}
        value={customer.notes}
        onChange={(event) => update('notes')(event.target.value)}
        className={`resize-y py-3 ${fieldClass}`}
      />

      {shipping && quote?.status === 'ok' && quote.route && quote.km !== undefined && (
        <RouteSheetView
          route={quote.route}
          km={quote.km}
          title={`Hoja de ruta · ${store.name}`}
          originLabel={`${store.name} · ${store.address}`}
          destinationLabel={
            quote.pinned
              ? [customer.address.trim(), 'ubicación marcada en el mapa'].filter(Boolean).join(' · ')
              : (quote.label ?? customer.address)
          }
          printDetails={[
            ['Entrega', feeText(delivery)],
            ['Productos', formatMoney(total)],
          ]}
        />
      )}

      <dl className="flex flex-col gap-1 text-sm">
        <div className="flex justify-between">
          <dt>Productos</dt>
          <dd>{formatMoney(total)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>{shipping ? 'Envío' : 'Retiro'}</dt>
          <dd>{shipping ? feeText(delivery).replace('Envío: ', '') : 'Sin costo'}</dd>
        </div>
        <div className="flex justify-between font-display text-lg font-bold">
          <dt>Total</dt>
          <dd>{delivery.fee === null ? `${formatMoney(total)} + envío` : formatMoney(total + delivery.fee)}</dd>
        </div>
      </dl>

      <button
        type="button"
        onClick={handleSend}
        disabled={busy}
        aria-disabled={!ready || busy}
        className={`flex min-h-[52px] items-center justify-center rounded-[10px] text-base font-semibold text-white ${
          ready && !busy ? 'bg-wa hover:brightness-110' : 'bg-wa-off'
        }`}
      >
        {busy ? 'Enviando pedido…' : 'Finalizar pedido por WhatsApp'}
      </button>

      <p
        role="status"
        className={`text-[13px] leading-normal ${rejected || (!ready && tried && !notice) ? 'text-danger' : 'text-muted'}`}
      >
        {hint}
      </p>
    </form>
  );
}
