import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAdminBackup } from '../server/backup.js';
import { emptyServerData } from '../server/db.js';
import { changeOrderStatus, createOrder, parseOrderInput, updateOrderDetails } from '../server/orders.js';
import { filterAndSort } from '../src/lib/catalog.js';
import { isValidPhone } from '../src/lib/whatsapp.js';

const category = { id: 'c', label: 'Baños', color: 'teal' as const };
const product = { id: 'p1', category: 'c', name: 'Jabón líquido', model: 'J1', code: '1', size: '1 L', active: true, price: 100, discount: 0, description: '' };
const body = (quantity: number, phone?: string) => ({
  customer: { name: 'Ana Pérez', phone, address: '', city: '', notes: '' },
  delivery: { method: 'pickup' },
  items: [{ productId: 'p1', quantity }],
});
const withStock = (quantity: number) => {
  const data = emptyServerData();
  data.movements.push({ id: 'm', createdAt: 1, date: '2026-12-01', note: '', type: 'purchase', productId: 'p1', quantity, unitCost: 50 });
  return data;
};

test('acepta celulares argentinos y rechaza los que no reciben WhatsApp', () => {
  for (const phone of ['381 555-1234', '0381 5551234', '+54 9 381 555 1234', '+1 202 555 0100']) assert.ok(isValidPhone(phone), phone);
  for (const phone of ['', '555-1234', '381 15 555-1234', 'llamame']) assert.ok(!isValidPhone(phone), phone);
  assert.equal(parseOrderInput(body(1, '381 555-1234'), [product]).customer.phone, '381 555-1234');
  assert.equal(parseOrderInput(body(1), [product]).customer.phone, undefined);
  assert.throws(() => parseOrderInput(body(1, '123'), [product]), /celular/);
});

test('no registra un pedido que supera el stock o de un producto sin stock cargado', () => {
  const data = withStock(2);
  assert.throws(() => createOrder(data, parseOrderInput(body(3), [product]), [product]), { status: 422, message: /quedan 2/ });
  assert.equal(data.orders.length, 0);
  createOrder(data, parseOrderInput(body(2), [product]), [product]);
  assert.equal(data.orders.length, 1);
  assert.throws(() => createOrder(emptyServerData(), parseOrderInput(body(1), [product]), [product]), { status: 422, message: /sin stock/ });
});

test('guarda el avance y el cobro, y entran en el respaldo', () => {
  const data = withStock(5);
  const { id } = createOrder(data, parseOrderInput(body(1, '3815551234'), [product]), [product]);
  updateOrderDetails(data, id, { stage: 'preparing', paid: true });
  assert.equal(data.orders[0].stage, 'preparing');
  assert.throws(() => updateOrderDetails(data, id, { stage: 'otro' }), /Avance inválido/);
  const backup = parseAdminBackup(JSON.parse(JSON.stringify({ ...data, categories: [category], products: [product], tips: [] })));
  assert.equal(backup.data.orders[0].customer.phone, '3815551234');
  assert.equal(backup.data.orders[0].paid, true);

  changeOrderStatus(data, id, 'completed', '2026-12-02', [product]);
  assert.equal(data.orders[0].paid, true);
  assert.throws(() => updateOrderDetails(data, id, { stage: 'shipped' }), { status: 409 });
});

test('la búsqueda ignora tildes y mayúsculas', () => {
  for (const query of ['jabon', 'JABÓN', 'banos']) {
    assert.equal(filterAndSort([product], { category: 'all', query, sort: 'featured' }, [category]).length, 1, query);
  }
});
