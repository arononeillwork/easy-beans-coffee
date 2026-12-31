import test from 'node:test';
import assert from 'node:assert/strict';
import type { MenuItem, MenuResponse } from '@/features/order/types';
import { reorderLines } from '@/server/orders/reorder';

const latte: MenuItem = {
  id: 'LATTE', name: 'Latte', soldOut: false, kind: 'drink', imageUrl: 'https://square/mug.png',
  variations: [{ id: 'HOT', name: 'Hot / Caliente', priceCents: 400, currency: 'EUR' }],
  modifierGroups: [{
    id: 'MILK', name: 'Milk', required: true, minSelected: 1, maxSelected: 1,
    modifiers: [{ id: 'OAT', name: 'Oat / Avena', priceCents: 50 }],
  }],
};
const chia: MenuItem = {
  id: 'CHIA', name: 'Chia Deal', soldOut: false, kind: 'drink', imageUrl: 'https://square/chia.png',
  variations: [{ id: 'DEAL', name: 'Regular', priceCents: 1000, currency: 'EUR' }], modifierGroups: [],
};
const menu = (...items: MenuItem[]): MenuResponse => ({
  categories: [{ id: 'C', name: 'All', sortOrder: 0, kind: 'drink', items }], locationId: 'L', currency: 'EUR', fetchedAt: '',
});

test('a past line comes back whole, at today’s price, with its ticket note', () => {
  const past = [{ name: 'Latte', quantity: '2', catalogObjectId: 'HOT', modifiers: [{ catalogObjectId: 'OAT' }], note: 'en lata' }];
  const { lines, missing } = reorderLines(past, menu(latte), 'en');
  assert.deepEqual(missing, []);
  assert.equal(lines[0].quantity, 2);
  assert.equal(lines[0].unitPriceCents, 450);
  assert.equal(lines[0].note, 'en lata');
  assert.deepEqual(lines[0].modifierNames, ['in a can', 'Oat']);
  // Square's photo of it is the sit-in mug.
  assert.equal(lines[0].imageUrl, undefined);
});

test('the chia deal keeps its flavours, in the reader’s language', () => {
  const past = [{ quantity: '1', catalogObjectId: 'DEAL', note: '2 × Fresa, 1 × Mora' }];
  const { lines } = reorderLines(past, menu(chia), 'en', new Map([['Fresa', 'Strawberry']]));
  assert.deepEqual(lines[0].modifierNames, ['2 × Strawberry', '1 × Mora']);
  assert.equal(lines[0].note, '2 × Fresa, 1 × Mora');
  assert.equal(lines[0].imageUrl, 'https://square/chia.png');
});

test('sold out, off the menu, or an extra that’s gone: named, not swapped', () => {
  const past = [
    { name: 'Latte', quantity: '1', catalogObjectId: 'HOT', modifiers: [{ catalogObjectId: 'GONE' }] },
    { name: 'Latte', quantity: '1', catalogObjectId: 'HOT' },
    { name: 'Bun / Bollo', quantity: '1', catalogObjectId: 'OLD' },
    { name: 'Chia Deal', quantity: '1', catalogObjectId: 'DEAL' },
  ];
  const { lines, missing } = reorderLines(past, menu(latte, { ...chia, soldOut: true }), 'es');
  assert.deepEqual(lines, []);
  assert.deepEqual(missing, ['Latte', 'Latte', 'Bollo', 'Chia Deal']);
});
