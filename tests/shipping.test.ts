import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SHIPPING_SETTINGS } from '../src/defaults.js';
import { shippingFee } from '../src/lib/shipping.js';
import { emptyServerData, parseServerData } from '../server/db.js';

test('charges the per-kilometer rate from the configured distance', () => {
  assert.equal(shippingFee(1.9), 0);
  assert.equal(shippingFee(2), 2000);
  assert.equal(shippingFee(2.5), 2500);
  assert.equal(shippingFee(3), 3000);
});

test('charges only by distance with no maximum delivery range', () => {
  assert.equal(shippingFee(1200), 1_200_000);
  assert.equal(shippingFee(null), null);
});

test('migrates saved flat-distance settings to the per-kilometer defaults', () => {
  const previous = emptyServerData();
  const migrated = parseServerData({
    ...previous,
    settings: {
      ...previous.settings,
      shipping: {
        tiers: [{ upToKm: 2, price: 0 }],
        freeShippingFrom: 30_000,
        maxShippingKm: 30,
      },
    },
  });

  assert.deepEqual(migrated.settings.shipping, {
    chargeFromKm: 2,
    pricePerKm: 1000,
    freeFromAmount: 0,
  });
});

test('ships for free from the configured purchase amount, at any distance', () => {
  const settings = { ...DEFAULT_SHIPPING_SETTINGS, freeFromAmount: 30_000 };
  assert.equal(shippingFee(10, settings, 29_999), 10_000);
  assert.equal(shippingFee(10, settings, 30_000), 0);
  assert.equal(shippingFee(10, settings, 29_999.9999999), 0);
  assert.equal(shippingFee(null, settings, 30_000), 0);
  assert.equal(shippingFee(10, DEFAULT_SHIPPING_SETTINGS, 1_000_000), 10_000);
});
