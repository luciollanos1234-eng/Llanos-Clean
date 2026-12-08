import { useState } from 'react';
import { STORE } from '@/config';
import { submitOrder } from '@/lib/ordersApi';
import { buildOrderMessage, buildWhatsAppUrl } from '@/lib/whatsapp';
import type { CartLine, CustomerData } from '@/types';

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
  const [customer, setCustomer] = useState<CustomerData>(EMPTY_CUSTOMER);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const update = (field: keyof CustomerData) => (value: string) =>
    setCustomer((prev) => ({ ...prev, [field]: value }));

  const missing: string[] = [];
  if (lines.length === 0) missing.push('agregá al menos un producto');
  if (!firstName.trim()) missing.push('tu nombre');
  if (!lastName.trim()) missing.push('tu apellido');
  if (!customer.address.trim()) missing.push('la dirección de envío');
  if (!customer.city.trim()) missing.push('la localidad');
  const ready = missing.length === 0;

  const handleSend = async () => {
    if (!ready) {
      setTried(true);
      return;
    }

    setBusy(true);
    setNotice(null);

    // La ventana se abre ya, dentro del clic, para que el navegador no la bloquee al volver del servidor.
    const popup = window.open('', '_blank');
    if (popup) popup.opener = null;

    const checkoutCustomer = {
      ...customer,
      name: `${firstName.trim()} ${lastName.trim()}`.trim(),
    };
    const orderNumber = await submitOrder(checkoutCustomer, lines);
    const message = buildOrderMessage({ customer: checkoutCustomer, lines, totalUnits, total, orderNumber });
    const url = buildWhatsAppUrl(STORE.whatsappNumber, message);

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
  if (notice) {
    hint = notice;
  } else if (!ready) {
    hint = `${tried ? 'Falta completar' : 'Para enviar el pedido'}: ${missing.join(', ')}.`;
  } else if (!STORE.whatsappNumber) {
    hint =
      'Al tocar el botón se registra el pedido y se abre WhatsApp. Configurá el número de la tienda en VITE_WHATSAPP_NUMBER (.env).';
  } else {
    hint = 'Se registra tu pedido y se abre WhatsApp con el detalle, la dirección y el total a cobrar.';
  }

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-[14px] bg-surface p-5"
    >
      <h3 className="font-display text-xl font-semibold">Datos de envío</h3>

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
        Localidad
      </label>
      <input
        id="customer-city"
        type="text"
        autoComplete="address-level2"
        value={customer.city}
        onChange={(event) => update('city')(event.target.value)}
        className={`h-12 ${fieldClass}`}
      />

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
        className={`text-[13px] leading-normal ${!ready && tried && !notice ? 'text-danger' : 'text-muted'}`}
      >
        {hint}
      </p>
    </form>
  );
}
