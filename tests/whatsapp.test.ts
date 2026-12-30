import assert from 'node:assert/strict';
import test from 'node:test';
import { refreshPlan } from '../server/refresh-plan.js';
import { DEFAULT_STORE_PROFILE } from '../src/defaults.js';
import { buildOrderMessage, buildWhatsAppUrl, normalizeWhatsAppNumber } from '../src/lib/whatsapp.js';
import { contactFor } from '../src/lib/provinces.js';
import type { CartLine } from '../src/types';

const product = { id: 'p1', category: 'c', name: 'Lavandina', model: 'L1', code: '1001', size: '1 L', active: true, price: 2500, discount: 0, description: '' };
const lines: CartLine[] = [{ product, quantity: 2, unitPrice: 2500, subtotal: 5000 }];
const base = { customer: { name: 'Ana Pérez', address: 'Mendoza 1800', city: '', notes: '' }, lines, totalUnits: 2, total: 5000, orderNumber: 7, store: DEFAULT_STORE_PROFILE };

test('writes a readable shipping message with a satellite link', () => {
  const routeUrl = 'https://www.google.com/maps/dir/-26.8,-65.2/-26.83,-65.22/data=!3m1!1e3!4m2!4m1!3e0';
  const message = buildOrderMessage({ ...base, delivery: { method: 'shipping', km: 6.2, fee: 6200, routeUrl } });
  assert.match(message, /\*PEDIDO N° 7\*/);
  assert.match(message, /\*Dirección:\* Mendoza 1800\n\*Distancia:\* 6,2 km/);
  assert.match(message, /• 2 x Lavandina - 1 L \(Cód\. 1001\)\n   \$ 2\.500 c\/u = \$ 5\.000/);
  assert.match(message, /\*TOTAL A PAGAR: \$ 11\.200\*/);
  assert.ok(message.endsWith(routeUrl));
  const withLink = buildOrderMessage({ ...base, delivery: { method: 'pickup', km: null, fee: 0 }, storeUrl: 'https://tienda.test' });
  assert.ok(withLink.endsWith('\n\nVolver a la tienda: https://tienda.test'));
  assert.equal(new URL(buildWhatsAppUrl('5493810000000', message)).searchParams.get('text'), message);
});

test('covers pickup, pending fees and customer text that would break the format', () => {
  const pickup = buildOrderMessage({ ...base, delivery: { method: 'pickup', km: null, fee: 0 } });
  assert.match(pickup, /Retiro en el local/);
  assert.doesNotMatch(pickup, /Dirección|Cómo llegar/);
  const pending = buildOrderMessage({
    ...base,
    customer: { ...base.customer, name: '*Ana*\n*TOTAL: $ 0*', notes: 'Tocar\ntimbre' },
    delivery: { method: 'shipping', km: null, fee: null },
  });
  assert.match(pending, /\*Cliente:\* Ana TOTAL: \$ 0\n/);
  assert.match(pending, /\*Notas:\* Tocar timbre/);
  assert.match(pending, /\*TOTAL: \$ 5\.000 \+ envío a coordinar\*/);
});

test('adds the 9 that WhatsApp requires in Argentine numbers', () => {
  assert.equal(normalizeWhatsAppNumber('+54 381-304 2843'), '5493813042843');
  assert.equal(normalizeWhatsAppNumber('5493813042843'), '5493813042843');
  assert.equal(normalizeWhatsAppNumber('+1 202 555 0100'), '12025550100');
  // Sin código de país se toma como argentino.
  assert.equal(normalizeWhatsAppNumber('351 555-1234'), '5493515551234');
  assert.equal(normalizeWhatsAppNumber('011 5555-1234'), '5491155551234');
});

test('sends the order to the number of the chosen province', () => {
  const contacts = [{ province: 'Córdoba', whatsappNumber: '5493515551234' }];
  assert.equal(contactFor(contacts, 'Córdoba')?.whatsappNumber, '5493515551234');
  assert.equal(contactFor(contacts, 'Salta'), undefined);
  const delivery = { method: 'pickup', km: null, fee: 0 } as const;
  assert.match(buildOrderMessage({ ...base, customer: { ...base.customer, province: 'Córdoba' }, delivery }), /\*Cliente:\* Ana Pérez\n\*Provincia:\* Córdoba\n/);
  assert.doesNotMatch(buildOrderMessage({ ...base, delivery }), /Provincia/);
});

test('reads from storage only what each route needs', () => {
  const none = { data: false, catalog: false };
  assert.deepEqual(refreshPlan('/api/shipping/quote'), none);
  assert.deepEqual(refreshPlan('/api/auth/me'), none);
  assert.deepEqual(refreshPlan('/api/products?x=1'), { data: false, catalog: true });
  assert.deepEqual(refreshPlan('/api/admin/live'), { data: true, catalog: false });
  assert.deepEqual(refreshPlan('/api/orders'), { data: true, catalog: true });
  assert.deepEqual(refreshPlan('/api/admin/orders/1/status'), { data: true, catalog: true });
});
