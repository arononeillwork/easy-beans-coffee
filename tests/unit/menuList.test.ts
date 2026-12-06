import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAgentMenu, type AgentMenu, type AgentMenuItem } from '@/features/menu/agentMenu';
import { buildMenuList, type ListCategory } from '@/features/menu/list/menuList';
import { EMPTY_PRICE_BOOK, toPriceBook } from '@/features/menu/priceBook';
import { SECTIONS } from '@/features/menu/drinks';
import { MenuBuilder, MenuItemBuilder } from '../e2e/builders/menuBuilder';

/**
 * The menu as a list (/order, where the receipts' QR code lands). It reads the
 * same price book as the studio and the café TV, so what must hold is how it
 * reads it:
 *   - the categories are the Business Agent's, in the agent's order, with the
 *     known ones in Spanish too; the bags of coffee go last, then the extras
 *   - hot and iced stay two prices; sit in / takeaway is one
 *   - an item sold several ways at one price is one price with its ways listed;
 *     at several prices, a line each
 *   - the extras are Square's modifier prices: what costs extra, the milk at no
 *     charge, and never a list that isn't served yet (cold foam)
 *   - without the agent, the site's own sections; without Square, no prices
 */

const listed = (name: string, more: Partial<AgentMenuItem> = {}): AgentMenuItem => ({
  id: `agent-${name}`,
  name,
  description: null,
  photo_url: null,
  featured: false,
  price: null,
  price_label: null,
  variants: [],
  square_id: null,
  ...more,
});

function squareMenu() {
  return new MenuBuilder()
    .withCategory('Classics', [
      new MenuItemBuilder('Flat White')
        .withVariation('Hot', 380)
        .withVariation('Iced', 480)
        .withModifierGroup('Milk', [['Whole', 0], ['Oat', 0]], { required: true, max: 1 })
        .withModifierGroup('Syrup', [['Caramel', 50], ['Vanilla', 50]], { max: 3 })
        .withModifierGroup('Extra Shot', [['Extra Espresso Shot', 50]], { max: 1 })
        .withModifierGroup('Cold Foam', [['Ube', 100]], { max: 1 })
        .build(),
      new MenuItemBuilder('Espresso').withVariation('Regular', 200).build(),
      new MenuItemBuilder('Bumble Coffee').withVariation('Iced', 600).build(),
      new MenuItemBuilder('Mocha').withVariation('Hot', 450).soldOut().build(),
    ])
    .withCategory('Smoothies', [
      new MenuItemBuilder('Tropical').withVariation('Sit In', 650).withVariation('Takeaway', 650).build(),
    ])
    .withCategory('Cold Drinks', [
      new MenuItemBuilder('Soft Drinks').withVariation('Coca Cola', 250).withVariation('Fanta', 250).build(),
    ])
    .withCategory('Bakery', [
      new MenuItemBuilder('Croissant').withVariation('Regular', 270).build(),
      new MenuItemBuilder('Pain au Chocolat').withVariation('Regular', 330).build(),
    ])
    .withCategory('Food', [
      new MenuItemBuilder('Tostada')
        .withVariation('Spanish Classic', 300)
        .withVariation('Spanish Special', 750)
        .withModifierGroup('Tostada Toppings', [['Avocado / Aguacate', 150], ['Egg / Huevo', 100]], { max: 3 })
        .withModifierGroup('Temperatura', [['Poco hecho', 0]], { max: 1 })
        .build(),
      new MenuItemBuilder('Biscoff Crunch Pancakes').withVariation('Regular', 750).build(),
    ])
    .withCategory('Coffee Bags', [
      new MenuItemBuilder('Coco Brew').withVariation('1kg', 3500).withVariation('250g', 1500).build(),
    ])
    .build();
}

/** The agent's menu: its own order (speciality-style: smoothies first), and a category the site has never heard of. */
function agentMenu(): AgentMenu {
  return {
    version: 1,
    business: { id: 1, name: 'Easy Beans Coffee', currency: 'EUR' },
    source: 'square',
    generated_at: '2026-12-06T09:00:00Z',
    sections: [
      { name: 'Smoothies', extras: false, items: [listed('Tropical')] },
      { name: 'Classics', extras: false, items: [listed('Espresso'), listed('Flat White'), listed('Bumble Coffee'), listed('Mocha')] },
      { name: 'Coffee Bags', extras: false, items: [listed('Coco Brew', { description: 'Dark roast.' })] },
      { name: 'Cold Drinks', extras: false, items: [listed('Soft Drinks')] },
      { name: 'Bakery', extras: false, items: [listed('Croissant'), listed('Pain au Chocolat')] },
      { name: 'Food', extras: false, items: [listed('Tostada', { description: 'Toasted bread, the Spanish way.' })] },
      {
        name: 'Pancakes & Crêpes',
        extras: false,
        items: [listed('Biscoff Crunch Pancakes', { description: 'With Biscoff and crunchy biscuit.' })],
      },
    ],
  };
}

function list(): ListCategory[] {
  const book = applyAgentMenu(toPriceBook(squareMenu(), '2026-12-06'), agentMenu()).book;
  return buildMenuList(book);
}

const category = (categories: ListCategory[], id: string) => {
  const found = categories.find((entry) => entry.id === id);
  assert.ok(found, `no category ${id} in ${categories.map((entry) => entry.id).join(', ')}`);
  return found;
};
const row = (categories: ListCategory[], categoryId: string, name: string) => {
  const found = category(categories, categoryId).rows.find((entry) => entry.name.en === name);
  assert.ok(found, `no ${name} in ${categoryId}`);
  return found;
};

test('the categories are the agent’s, in its order, then the coffee bags, then the extras', () => {
  const categories = list();
  assert.deepEqual(
    categories.map((entry) => entry.id),
    ['smoothies', 'classics', 'cold-drinks', 'bakery', 'food', 'pancakes-crepes', 'coffee-bags', 'extras'],
  );
  assert.deepEqual(category(categories, 'classics').name, { en: 'Classics', es: 'Clásicos' });
  assert.deepEqual(category(categories, 'pancakes-crepes').name, { en: 'Pancakes & crêpes', es: 'Tortitas y crepes' });
});

test('a category the list has no Spanish for shows as the agent writes it', () => {
  const menu = agentMenu();
  menu.sections[0].name = 'Brunch Bits';
  const book = applyAgentMenu(toPriceBook(squareMenu(), '2026-12-06'), menu).book;
  assert.deepEqual(category(buildMenuList(book), 'brunch-bits').name, { en: 'Brunch Bits', es: 'Brunch Bits' });
});

test('hot and iced are two prices, under the columns; a single price sits under hot', () => {
  const categories = list();
  const classics = category(categories, 'classics');
  assert.equal(classics.tempColumns, true);
  assert.deepEqual(row(categories, 'classics', 'Flat White').price, { kind: 'temp', hot: 380, iced: 480 });
  assert.deepEqual(row(categories, 'classics', 'Bumble Coffee').price, { kind: 'temp', hot: undefined, iced: 600 });
  assert.deepEqual(row(categories, 'classics', 'Espresso').price, { kind: 'one', cents: 200 });
  assert.equal(category(categories, 'bakery').tempColumns, false);
});

test('sit in and takeaway are one price', () => {
  assert.deepEqual(row(list(), 'smoothies', 'Tropical').price, { kind: 'one', cents: 650 });
});

test('ways at one price are listed under it; at several prices, a line each', () => {
  const categories = list();
  const soft = row(categories, 'cold-drinks', 'Soft Drinks');
  assert.deepEqual(soft.price, { kind: 'one', cents: 250 });
  // The board's names where it has them: Square's "Fanta" is the orange one.
  assert.equal(soft.options?.es, 'Coca-Cola · Fanta Naranja');
  assert.equal(soft.choices, null);

  const tostada = row(categories, 'food', 'Tostada');
  assert.equal(tostada.options, null);
  assert.deepEqual(
    tostada.choices?.map((choice) => [choice.name.en, choice.cents]),
    [
      ['Spanish Classic', 300],
      ['Spanish Special', 750],
    ],
  );

  const bag = row(categories, 'coffee-bags', 'Coco Brew');
  assert.deepEqual(bag.choices?.map((choice) => choice.cents), [3500, 1500]);
});

test('the line under a name: the board’s tagline, the agent’s description, never one every row shares', () => {
  const categories = list();
  assert.equal(row(categories, 'classics', 'Flat White').note?.es, 'Pequeño, fuerte, sedoso');
  assert.equal(row(categories, 'pancakes-crepes', 'Biscoff Crunch Pancakes').note?.en, 'With Biscoff and crunchy biscuit.');
  // Every pastry is "From the counter" on the board: on a list it says nothing.
  assert.equal(row(categories, 'bakery', 'Croissant').note, null);
  assert.equal(row(categories, 'bakery', 'Pain au Chocolat').note, null);
});

test('sold out is said on the row', () => {
  const categories = list();
  assert.equal(row(categories, 'classics', 'Mocha').soldOut, true);
  assert.equal(row(categories, 'classics', 'Flat White').soldOut, false);
});

test('the extras: what costs extra, the milk at no charge, never what isn’t served yet', () => {
  const extras = category(list(), 'extras');
  const byName = new Map(extras.rows.map((entry) => [entry.name.en, entry]));
  assert.deepEqual([...byName.keys()], ['Milk', 'Syrup', 'Extra shot', 'On your tostada']);
  assert.ok(extras.rows.every((entry) => entry.extra));

  assert.deepEqual(byName.get('Milk')?.price, { kind: 'one', cents: 0 });
  assert.equal(byName.get('Milk')?.options?.en, 'Whole · Oat');
  assert.deepEqual(byName.get('Syrup')?.price, { kind: 'one', cents: 50 });
  // One modifier: its name would only repeat the list's.
  assert.equal(byName.get('Extra shot')?.options, null);
  // Square names these both ways; each language gets its own.
  assert.deepEqual(
    byName.get('On your tostada')?.choices?.map((choice) => choice.name),
    [
      { en: 'Avocado', es: 'Aguacate' },
      { en: 'Egg', es: 'Huevo' },
    ],
  );
  assert.equal(byName.has('Cold foam'), false);
  assert.equal(byName.has('Temperatura'), false);
});

test('without the agent, the site’s own sections, in the site’s order', () => {
  const categories = buildMenuList(toPriceBook(squareMenu(), '2026-12-06'));
  const ids = categories.filter((entry) => entry.id !== 'extras').map((entry) => entry.name.en);
  const order = SECTIONS.map((section) => section.label.en);
  assert.deepEqual(ids, order.filter((name) => ids.includes(name)));
  assert.equal(ids[0], 'Coffee');
});

test('without Square, the menu is still all there, without prices', () => {
  const categories = buildMenuList(EMPTY_PRICE_BOOK);
  assert.ok(categories.length > 3);
  const rows = categories.flatMap((entry) => entry.rows);
  assert.ok(rows.length > 20);
  for (const entry of rows) {
    if (entry.price.kind === 'one') assert.equal(entry.price.cents, undefined, entry.name.en);
    else assert.deepEqual([entry.price.hot, entry.price.iced], [undefined, undefined], entry.name.en);
  }
  assert.equal(categories.some((entry) => entry.id === 'extras'), false);
});
