import assert from 'node:assert/strict';
import test from 'node:test';
import { computeAccounting } from '../src/features/admin/lib/accounting.js';
import type { AdminData, Movement } from '../src/features/admin/types.js';

const base = { date: '2026-12-01', note: '', productId: 'p1' };
const buy = (id: string, quantity: number): Movement => ({ ...base, id, createdAt: 1, type: 'purchase', quantity, unitCost: 100 });
const sell = (id: string, quantity: number, unitPrice: number): Movement => ({ ...base, id, createdAt: 2, type: 'sale', quantity, unitPrice });

const compute = (movements: Movement[]) =>
  computeAccounting({ version: 1, settings: { initialInvestment: 1_000_000, minStock: {} }, movements } as unknown as AdminData);

test('la inversión es lo gastado en stock, no el capital inicial', () => {
  const result = compute([buy('a', 10)]);
  assert.equal(result.invested, 1000);
  assert.equal(result.balance, -1000);
  assert.equal(result.recovered, 0);
  assert.equal(result.cash, 999_000);
});

test('la ganancia de las ventas descuenta la inversión hasta superarla', () => {
  const partial = compute([buy('a', 10), sell('b', 4, 150)]);
  assert.equal(partial.net, 200);
  assert.equal(partial.balance, -800);
  assert.equal(partial.recovered, 0.2);

  const exceeded = compute([buy('a', 10), sell('b', 10, 250)]);
  assert.equal(exceeded.balance, 500);
});

test('sin compras no hay porcentaje de recupero', () => {
  assert.equal(compute([]).recovered, null);
});

test('el envío de un pedido concretado suma una sola vez, aunque tenga varios productos', () => {
  const sale = (id: string, productId: string): Movement => ({ ...sell(id, 1, 150), productId, orderId: 'o1' }) as Movement;
  const order = { id: 'o1', status: 'completed', delivery: { method: 'shipping', km: 5, fee: 500 } };
  const pending = { id: 'o2', status: 'pending', delivery: { method: 'shipping', km: 5, fee: 900 } };
  const result = computeAccounting({
    version: 1,
    settings: { initialInvestment: 0, minStock: {} },
    movements: [buy('a', 10), { ...buy('b', 10), productId: 'p2' }, sale('c', 'p1'), sale('d', 'p2')],
    orders: [order, pending],
  } as never);
  assert.equal(result.shippingIncome, 500);
  assert.equal(result.net, 600);
  assert.equal(result.months[0].net, 600);
  assert.deepEqual(result.productStats.get('p1'), { units: 1, revenue: 150, profit: 50 });
});
