import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SHIPPING_SETTINGS } from '../src/defaults.js';
import { shippingFee } from '../src/lib/shipping.js';
import { emptyServerData, parseServerData } from '../server/db.js';

test('charges the per-kilometer rate from the configured distance', () => {
  assert.equal(shippingFee(1.9, 0), 0);
  assert.equal(shippingFee(2, 0), 2000);
  assert.equal(shippingFee(2.5, 0), 2500);
  assert.equal(shippingFee(3, 0), 3000);
});

test('keeps free-shipping thresholds and maximum delivery distance', () => {
  const settings = {
    ...DEFAULT_SHIPPING_SETTINGS,
    freeShippingFrom: 30_000,
  };
  assert.equal(shippingFee(2, 30_000, settings), 0);
  assert.equal(shippingFee(30.1, 0, settings), null);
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
    freeShippingFrom: 30_000,
    maxShippingKm: 30,
  });
});
