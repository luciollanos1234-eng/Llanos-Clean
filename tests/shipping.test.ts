import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SHIPPING_SETTINGS } from '../src/defaults.js';
import { shippingFee } from '../src/lib/shipping.js';
import { emptyServerData, parseServerData } from '../server/db.js';
import { quoteShipping } from '../server/shipping.js';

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
  });
});

test('quotes a routable address without a city or country restriction', async () => {
  const savedEnv = {
    ORS_API_KEY: process.env.ORS_API_KEY,
    SHIPPING_ORIGIN_LAT: process.env.SHIPPING_ORIGIN_LAT,
    SHIPPING_ORIGIN_LNG: process.env.SHIPPING_ORIGIN_LNG,
  };
  const originalFetch = globalThis.fetch;
  const requests: URL[] = [];
  process.env.ORS_API_KEY = 'test-key';
  process.env.SHIPPING_ORIGIN_LAT = '-34.6';
  process.env.SHIPPING_ORIGIN_LNG = '-58.4';
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    if (url.pathname === '/geocode/search') {
      return Response.json({
        features: [{
          geometry: { coordinates: [-58.5, -34.7] },
          properties: { label: '123 Main Street' },
        }],
      });
    }
    if (url.pathname === '/v2/directions/driving-car') {
      return Response.json({
        features: [{ properties: { summary: { distance: 1250 } } }],
      });
    }
    throw new Error(`Unexpected ORS request: ${url.pathname}`);
  };

  try {
    const quote = await quoteShipping('123 Main Street');
    assert.deepEqual(quote, { status: 'ok', km: 1.3, label: '123 Main Street' });
    const geocodeRequest = requests.find((url) => url.pathname === '/geocode/search');
    assert.equal(geocodeRequest?.searchParams.get('text'), '123 Main Street');
    assert.equal(geocodeRequest?.searchParams.has('boundary.country'), false);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
