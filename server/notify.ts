import type { Order } from '../src/features/admin/types';
import { formatMoney } from '../src/lib/format.js';
import { deliveryPlace } from '../src/lib/provinces.js';
import { feeText } from '../src/lib/shipping.js';
import { normalizeWhatsAppNumber } from '../src/lib/whatsapp.js';

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 4000;
const DEFAULT_FROM = 'LLANOS CLEAN <onboarding@resend.dev>';

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Los datos del cliente son texto libre: se limpian saltos de línea antes de usarlos en el asunto. */
const oneLine = (value: string): string => value.replace(/\s+/g, ' ').trim();

function adminUrl(): string | null {
  const explicit = process.env.SITE_URL?.trim();
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const base = explicit || (vercel ? `https://${vercel}` : '');
  return base ? `${base.replace(/\/+$/, '')}/admin` : null;
}

export function buildOrderEmail(order: Order): { subject: string; text: string; html: string } {
  const { customer } = order;
  const pickup = order.delivery?.method === 'pickup';
  const km = order.delivery?.km != null ? ` · ${order.delivery.km} km` : '';
  const deliveryText = `${feeText(order.delivery)}${pickup ? '' : km}`;
  const addressText = deliveryPlace(customer, order.delivery);
  const grand =
    order.delivery?.fee != null ? ` — con envío: ${formatMoney(order.total + order.delivery.fee)}` : '';
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const link = adminUrl();
  const lines = order.items.map((item) => {
    const name = item.productName ?? item.productId;
    const model = item.model ? ` (Modelo ${item.model})` : '';
    return {
      text: `- ${item.quantity} x ${name}${model} a ${formatMoney(item.unitPrice)} = ${formatMoney(item.quantity * item.unitPrice)}`,
      html: `<li>${item.quantity} x ${escapeHtml(name)}${escapeHtml(model)} a ${formatMoney(item.unitPrice)} = <b>${formatMoney(item.quantity * item.unitPrice)}</b></li>`,
    };
  });

  const subject = `Nuevo pedido N° ${order.number} · ${formatMoney(order.total)} · ${oneLine(customer.name).slice(0, 60)}`;

  const text = [
    `Nuevo pedido N° ${order.number}`,
    '',
    `Cliente: ${customer.name}`,
    customer.phone ? `Celular: ${customer.phone}` : '',
    `Entrega: ${addressText}`,
    `${deliveryText}`,
    order.delivery?.routeUrl ? `Ruta: ${order.delivery.routeUrl}` : '',
    customer.notes ? `Notas: ${customer.notes}` : '',
    '',
    'Productos:',
    ...lines.map((line) => line.text),
    '',
    `Cantidad total: ${units} unidades`,
    `Total productos: ${formatMoney(order.total)}${grand}`,
    link ? `\nVer y concretar en el panel: ${link}` : '',
  ]
    .filter((row, index, all) => row !== '' || all[index - 1] !== '')
    .join('\n');

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0e2a2b">
<h2 style="margin:0 0 12px">Nuevo pedido N° ${order.number}</h2>
<p style="margin:0 0 4px"><b>Cliente:</b> ${escapeHtml(customer.name)}</p>
${customer.phone ? `<p style="margin:0 0 4px"><b>Celular:</b> <a href="https://wa.me/${normalizeWhatsAppNumber(customer.phone)}">${escapeHtml(customer.phone)}</a></p>` : ''}
<p style="margin:0 0 4px"><b>Entrega:</b> ${escapeHtml(addressText)}</p>
<p style="margin:0 0 4px">${escapeHtml(deliveryText)}${order.delivery?.routeUrl ? ` · <a href="${escapeHtml(order.delivery.routeUrl)}">Ver ruta</a>` : ''}</p>
${customer.notes ? `<p style="margin:0 0 4px"><b>Notas:</b> ${escapeHtml(customer.notes)}</p>` : ''}
<p style="margin:16px 0 4px"><b>Productos</b></p>
<ul style="margin:0 0 12px;padding-left:20px">${lines.map((line) => line.html).join('')}</ul>
<p style="margin:0 0 4px">Cantidad total: ${units} unidades</p>
<p style="margin:0 0 16px;font-size:18px"><b>Total productos: ${formatMoney(order.total)}</b>${escapeHtml(grand)}</p>
${link ? `<p style="margin:0"><a href="${escapeHtml(link)}">Ver y concretar en el panel</a></p>` : ''}
</div>`;

  return { subject, text, html };
}

/**
 * Avisa por email que entró un pedido. Es opcional: sin RESEND_API_KEY y ORDER_NOTIFY_EMAIL no hace nada.
 * Nunca lanza errores: si el email falla, el pedido igual queda guardado.
 */
export async function notifyNewOrder(order: Order): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.ORDER_NOTIFY_EMAIL?.split(',')
    .map((address) => address.trim())
    .filter(Boolean);
  if (!apiKey || !to || to.length === 0) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const { subject, text, html } = buildOrderEmail(order);
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.ORDER_NOTIFY_FROM?.trim() || DEFAULT_FROM,
        to,
        subject,
        text,
        html,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error(`No se pudo enviar el aviso del pedido ${order.number}: respuesta ${response.status}.`);
    }
  } catch (error) {
    const reason = error instanceof Error ? error.name : 'error desconocido';
    console.error(`No se pudo enviar el aviso del pedido ${order.number}: ${reason}.`);
  } finally {
    clearTimeout(timer);
  }
}
