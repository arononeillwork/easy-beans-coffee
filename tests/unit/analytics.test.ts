import test from 'node:test';
import assert from 'node:assert/strict';
import { basket, cleanLocation, clickLabel, clubItem, contactKind, isOwnDetour, isPrivatePage, lineItem, parseMeasurementId } from '@/features/analytics/events';
import { getMeasurementId } from '@/server/businessAgent/analyticsFeed';

/**
 * What the site tells Google Analytics (src/features/analytics/events.ts):
 * nothing private leaves, and the products add up.
 *
 * Run with `npm run test:unit`.
 */

const site = 'https://www.easybeanscoffee.com';

test('an address keeps the link that brought them and loses everything private', () => {
  assert.equal(cleanLocation(`${site}/es/club?utm_source=instagram&utm_medium=story&utm_campaign=club&fbclid=x#top`), `${site}/es/club?utm_source=instagram&utm_medium=story&utm_campaign=club`);
  assert.equal(cleanLocation(`${site}/es/order/confirmation?token=0123456789abcdef`), `${site}/es/order/confirmation`);
  assert.equal(cleanLocation(`${site}/en/order/status/0123456789abcdef`), `${site}/en/order/status`);
  assert.equal(cleanLocation(`${site}/es?email=a@b.com&utm_campaign=a@b.com`), `${site}/es`);
});

test('nothing pressed on an account or an order is told; contact links say only what they are', () => {
  for (const path of ['/es/account', '/en/order/status/abc', '/es/order/confirmation']) assert.equal(isPrivatePage(path), true);
  for (const path of ['/es', '/es/order', '/en/club']) assert.equal(isPrivatePage(path), false);
  assert.equal(contactKind('mailto:a@b.com'), 'Email');
  assert.equal(contactKind('tel:+34600000000'), 'Phone');
  assert.equal(contactKind('https://wa.me/34600000000'), 'WhatsApp');
  assert.equal(contactKind(`${site}/es`), null);
  assert.equal(clickLabel('  Join \n the club '), 'Join the club');
  assert.equal(clickLabel('someone@example.com'), null);
  assert.equal(clickLabel(''), null);
});

test('back from paying or signing in isn’t a new visit; Google search is', () => {
  assert.equal(isOwnDetour('https://checkout.square.site/x'), true);
  assert.equal(isOwnDetour('https://accounts.google.com/'), true);
  assert.equal(isOwnDetour('https://www.google.com/'), false);
  assert.equal(isOwnDetour('https://notsquare.site/'), false);
  assert.equal(isOwnDetour(''), false);
});

test('products add up in euros, the club among them', () => {
  const line = lineItem({ itemId: 'I1', itemName: 'Flat white', variationName: 'Hot', unitPriceCents: 320, kind: 'drink' }, 3);
  assert.deepEqual(basket([line, clubItem({ name: 'Coffee club', price: 10 })]).value, 19.6);
  assert.equal(basket([lineItem({ itemId: 'a', itemName: 'a', variationName: '', unitPriceCents: 10, kind: undefined }, 3)]).value, 0.3);
});

test('only a real measurement ID is used', () => {
  assert.equal(parseMeasurementId({ version: 1, measurement_id: 'G-CAFE000001' }), 'G-CAFE000001');
  for (const bad of [null, {}, { version: 1, measurement_id: null }, { version: 2, measurement_id: 'G-CAFE000001' }, { version: 1, measurement_id: 'G-1"><script>' }]) assert.equal(parseMeasurementId(bad), null);
});

test('the ID is read from the Business Agent, never on a preview, and dropped once it’s disconnected', async () => {
  const realFetch = globalThis.fetch;
  const saved = { ...process.env };
  let status = 200;
  globalThis.fetch = (async () => new Response(JSON.stringify({ version: 1, business: { id: 1 }, measurement_id: 'G-CAFE000001' }), { status })) as typeof fetch;
  try {
    process.env.BUSINESS_AGENT_ANALYTICS_URL = 'https://agent.test/api/site/1/analytics';
    process.env.VERCEL_ENV = 'preview';
    assert.equal(await getMeasurementId(), null);
    process.env.VERCEL_ENV = 'production';
    assert.equal(await getMeasurementId(), 'G-CAFE000001');
    status = 404;
    assert.equal(await getMeasurementId(), null);
  } finally {
    globalThis.fetch = realFetch;
    process.env = saved;
  }
});
