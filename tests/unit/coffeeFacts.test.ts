import test from 'node:test';
import assert from 'node:assert/strict';
import { coffeeFacts } from '@/features/menu/coffeeFacts';

test('a single-size bag: size, then roast, origin and notes', () => {
  assert.deepEqual(
    coffeeFacts(
      '250g bag. Decaf. Colombia (Tolima), sugar-cane decaffeinated. Almond, panela and clove: a smooth, sweet espresso.',
    ),
    [
      { kind: 'size', text: '250g' },
      { kind: 'roast', text: 'Decaf' },
      { kind: 'origin', text: 'Colombia (Tolima), sugar-cane decaffeinated' },
      { kind: 'notes', text: 'Almond, panela and clove: a smooth, sweet espresso' },
    ],
  );
});

test('the Spanish size lead is read the same way', () => {
  assert.deepEqual(coffeeFacts('Bolsa de 1 kg. Dark roast. Brazil. Chocolate.')?.[0], { kind: 'size', text: '1 kg' });
});

test('a bag in two sizes has no size row, and anything after the notes is a tip', () => {
  assert.deepEqual(
    coffeeFacts(
      'Dark roast. Brazil, Mogiana (São Paulo). Caramel, nuts and chocolate: balanced and sweet. Lovely as filter.',
    ),
    [
      { kind: 'roast', text: 'Dark roast' },
      { kind: 'origin', text: 'Brazil, Mogiana (São Paulo)' },
      { kind: 'notes', text: 'Caramel, nuts and chocolate: balanced and sweet' },
      { kind: 'tip', text: 'Lovely as filter' },
    ],
  );
});

test('copy that is not a list of facts stays a paragraph', () => {
  assert.equal(coffeeFacts('Our house blend, roasted for espresso.'), null);
  assert.equal(coffeeFacts('250g bag. Our house blend.'), null);
  assert.equal(coffeeFacts(''), null);
});

test('Puchero shows no roast row, in either language', () => {
  for (const roast of ['Espresso roast', 'Tueste para espresso']) {
    assert.deepEqual(coffeeFacts(`${roast}. Brazil. Chocolate.`)?.map((fact) => fact.kind), ['origin', 'notes']);
  }
});
