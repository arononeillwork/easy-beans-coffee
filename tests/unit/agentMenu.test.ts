import test from 'node:test';
import assert from 'node:assert/strict';
import type { Square } from 'square';
import { normalizeCatalog } from '@/server/square/catalog';
import { applyAgentMenu, boardDrinks, cheapestFirst, forWebsite, forWebsiteBook, inOrderPageOrder, parseAgentMenu, websiteDrinks, type AgentMenu, type AgentMenuItem } from '@/features/menu/agentMenu';
import { buildDisplayBoard } from '@/features/menu/display/boardData';
import { composePrice, initialChoice, resolveOptions, stillToChoose, toCartLine, withDefaults } from '@/features/menu/compose';
import { EMPTY_PRICE_BOOK, indexPriceBook, toPriceBook } from '@/features/menu/priceBook';
import { DRINKS, groupOf } from '@/features/menu/drinks';

/**
 * The Business Agent decides what is on the menu; Square still prices and
 * sells it. What must never break:
 *   - without the agent, the board is the site's own (every drink in drinks.ts)
 *   - an item the agent does not list leaves the board, the home page run and
 *     the in-café board
 *   - an item the agent lists that the site has no copy for appears, in the
 *     right section, and can be ordered with Square's ids
 *   - the join is Square's item id first, so a name changed in the agent
 *     doesn't lose the item; then the name
 *   - the price shown is Square's (what is charged); a different agent price
 *     is reported, never shown
 *   - Square down: the board still follows the agent, without prices
 */

const LOCATION = 'LKGQR7QKGC2S0';

function variation(id: string, name: string, cents: number): Square.CatalogObject {
  return {
    type: 'ITEM_VARIATION',
    id,
    itemVariationData: { name, priceMoney: { amount: BigInt(cents), currency: 'EUR' } },
  } as Square.CatalogObject;
}

function item(id: string, name: string, variations: Square.CatalogObject[]): Square.CatalogObject {
  return { type: 'ITEM', id, itemData: { name, variations } } as Square.CatalogObject;
}

function squareBook() {
  return toPriceBook(
    normalizeCatalog(
      [
        item('SQ-FW', 'Flat White', [variation('fw-hot', 'Hot', 380), variation('fw-iced', 'Iced', 480)]),
        item('SQ-LATTE', 'Latte', [variation('l-hot', 'Hot', 400), variation('l-iced', 'Iced', 500)]),
        item('SQ-SOFT', 'Soft Drinks', [variation('cola', 'Coca Cola', 250), variation('sprite', 'Sprite', 250)]),
        item('SQ-BABY', 'Babyccino', [variation('baby-hot', 'Hot', 150)]),
        item('SQ-EXTRAS', 'EXTRAS', [variation('sausages', 'Sausages', 150), variation('eggs', 'Eggs', 150)]),
        // Counter-only: the site's own Square filter keeps it off, whatever the agent says.
        item('SQ-CCL', 'Cafe con Leche', [variation('ccl-hot', 'Hot', 300)]),
        item('SQ-CAKE', 'Blueberry Cheesecake', [variation('bc', 'Regular', 400)]),
        item('SQ-PROMO', 'PROMO ( Croissant + Cafe)', [variation('p', 'Regular', 600)]),
      ],
      LOCATION,
    ),
    '2026-11-05',
  );
}

const entry = (name: string, more: Partial<AgentMenuItem> = {}): AgentMenuItem => ({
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

function agentMenu(sections: AgentMenu['sections']): AgentMenu {
  return {
    version: 1,
    business: { id: 1, name: 'Easy Beans Coffee', currency: 'EUR' },
    source: 'square',
    generated_at: '2026-11-05T12:00:00Z',
    sections,
  };
}

/** The live shape: the agent reads Square, so ids and prices match. */
const LIVE = agentMenu([
  {
    name: 'Classics',
    extras: false,
    items: [
      entry('Flat White', { square_id: 'SQ-FW', price: 3.8, price_label: 'Hot', variants: [{ name: 'Iced', price: 4.8 }] }),
      entry('Babyccino', { square_id: 'SQ-BABY', price: 1.5, price_label: 'Hot', description: 'Warm milk foam for the little ones.' }),
      entry('Cafe con Leche', { square_id: 'SQ-CCL', price: 3, price_label: 'Hot' }),
    ],
  },
  {
    name: 'Cold Drinks',
    extras: false,
    items: [entry('Soft Drinks', { square_id: 'SQ-SOFT', price: 2.5, price_label: 'Coca Cola', variants: [{ name: 'Sprite', price: 2.5 }] })],
  },
  { name: 'Food', extras: false, items: [entry('Blueberry Cheesecake', { square_id: 'SQ-CAKE', price: 4 })] },
  // Square's modifier lists: options, never items on the board.
  { name: 'Extras', extras: true, items: [entry('Latte', { price: 0.5 })] },
]);

test('without the agent the board is the site’s own', () => {
  const book = squareBook();
  const { book: same, disagreements } = applyAgentMenu(book, null);
  assert.equal(same, book);
  assert.deepEqual(disagreements, []);
  assert.equal(boardDrinks(same), DRINKS);
});

test('an item the agent does not list leaves the board', () => {
  const { book } = applyAgentMenu(squareBook(), LIVE);
  const ids = boardDrinks(book).map((drink) => drink.id);
  assert.ok(ids.includes('flat-white'));
  assert.ok(ids.includes('soft-drinks'));
  // On Square, not on the agent's menu (the extras section doesn't count).
  assert.ok(!ids.includes('latte'));
  assert.ok(!book.items.some((i) => i.name === 'Latte'));
  assert.ok(!book.items.some((i) => i.name.startsWith('PROMO')));
  // Every drink the site knows but the agent doesn't list is gone too.
  assert.ok(!ids.includes('matcha-latte'));
});

test('an item the agent lists that the site has no copy for appears, and can be ordered', () => {
  const { book } = applyAgentMenu(squareBook(), LIVE);
  const board = boardDrinks(book);
  const baby = board.find((drink) => drink.square === 'Babyccino');
  assert.ok(baby, 'Babyccino is on the board');
  assert.equal(baby.id, 'menu-babyccino');
  assert.equal(baby.section, 'coffee');
  assert.deepEqual(baby.name, { en: 'Babyccino', es: 'Babyccino' });
  assert.deepEqual(baby.description, { en: 'Warm milk foam for the little ones.', es: 'Warm milk foam for the little ones.' });
  assert.deepEqual(baby.variations, { by: 'temp', hot: 'Hot', iced: undefined });

  const priced = indexPriceBook(book).get('babyccino');
  const price = composePrice(baby, priced, initialChoice(baby, priced));
  assert.equal(price.unitCents, 150);
  assert.equal(price.variationId, 'baby-hot');

  const cake = board.find((drink) => drink.square === 'Blueberry Cheesecake');
  assert.equal(cake?.section, 'food');
  assert.deepEqual(cake?.variations, { by: 'none', name: 'Regular' });
  // The site's own entries come first, then the agent's others in its order.
  assert.deepEqual(
    board.map((drink) => drink.id),
    ['flat-white', 'soft-drinks', 'menu-babyccino', 'menu-blueberry-cheesecake'],
  );
});

test('the site’s own filter still keeps counter-only items off, whatever the agent lists', () => {
  const { book } = applyAgentMenu(squareBook(), LIVE);
  assert.ok(!boardDrinks(book).some((drink) => drink.square === 'Cafe con Leche'));
});

test('joins on Square’s id first, so a renamed item keeps its price', () => {
  const renamed = agentMenu([
    { name: 'Classics', extras: false, items: [entry('Flat White (oat)', { square_id: 'SQ-FW', price: 3.8, price_label: 'Hot' })] },
  ]);
  const { book } = applyAgentMenu(squareBook(), renamed);
  assert.deepEqual(book.items.map((i) => [i.id, i.listing?.name]), [['SQ-FW', 'Flat White (oat)']]);
  // The site's flat white still matches by its Square name.
  assert.ok(boardDrinks(book).some((drink) => drink.id === 'flat-white'));
});

test('joins on the name when the agent has no Square id (a menu kept in the agent)', () => {
  const custom = agentMenu([{ name: 'Classics', extras: false, items: [entry('flat white', { price: 3.8, price_label: 'Hot' })] }]);
  const { book } = applyAgentMenu(squareBook(), custom);
  assert.deepEqual(book.items.map((i) => i.id), ['SQ-FW']);
});

test('shows the agent’s price, and reports where Square’s differs (Square still charges its own)', () => {
  const drifted = agentMenu([
    {
      name: 'Classics',
      extras: false,
      items: [entry('Flat White', { square_id: 'SQ-FW', price: 3.9, price_label: 'Hot', variants: [{ name: 'Iced', price: 4.8 }] })],
    },
  ]);
  const { book, disagreements } = applyAgentMenu(squareBook(), drifted);
  assert.deepEqual(
    book.items[0].variations.map((v) => [v.name, v.cents]),
    [['Hot', 390], ['Iced', 480]],
  );
  // What an order is placed with stays Square's.
  assert.deepEqual(book.items[0].variations.map((v) => v.id), squareBook().items.find((i) => i.name === 'Flat White')!.variations.map((v) => v.id));
  assert.deepEqual(disagreements, ['Flat White (Hot): agent 3.90, Square 3.80']);
  // The live shape agrees everywhere.
  assert.deepEqual(applyAgentMenu(squareBook(), LIVE).disagreements, []);
});

test('a way of selling the agent doesn’t name keeps its difference in Square, as the agent prices Square; no agent price keeps Square’s', () => {
  const book = squareBook();
  const flat = book.items.find((i) => i.name === 'Flat White')!; // Hot 3.80, Iced 4.80
  const soft = book.items.find((i) => i.name === 'Soft Drinks')!; // Coca Cola and Sprite, 2.50 each
  const menu = agentMenu([{ name: 'Classics', extras: false, items: [
    entry('Flat White', { square_id: flat.id, price: 4.1 }),
    entry('Soft Drinks', { square_id: soft.id, price: 2.7 }),
  ] }]);
  const { book: priced, disagreements } = applyAgentMenu(book, menu);
  const cents = (name: string) => priced.items.find((i) => i.name === name)!.variations.map((v) => v.cents);
  assert.deepEqual(cents('Flat White'), [410, 510], 'Iced stays a euro more');
  assert.deepEqual(cents('Soft Drinks'), [270, 270], 'one price stays one price');
  assert.equal(disagreements.length, 4);
  const unpriced = agentMenu([{ name: 'Classics', extras: false, items: [entry('Flat White', { square_id: flat.id, price: null })] }]);
  assert.deepEqual(applyAgentMenu(book, unpriced).book.items[0].variations.map((v) => v.cents), [380, 480]);
});

test('Square down: the board still follows the agent, without prices', () => {
  const { book } = applyAgentMenu(EMPTY_PRICE_BOOK, LIVE);
  assert.deepEqual(book.items, []);
  const ids = boardDrinks(book).map((drink) => drink.id);
  assert.deepEqual(ids, ['flat-white', 'soft-drinks']);
});

test('the in-café board follows the agent too', () => {
  const { book } = applyAgentMenu(squareBook(), LIVE);
  const rows = buildDisplayBoard(book).flatMap((section) => section.rows.map((row) => row.id));
  assert.ok(rows.includes('flat-white'));
  assert.ok(rows.includes('menu-babyccino'));
  assert.ok(!rows.includes('latte'));
});

test('several ways an item is sold, none of them hot or iced, become a pick', () => {
  const shelf = agentMenu([{ name: 'Food', extras: false, items: [entry('EXTRAS', { square_id: 'SQ-EXTRAS', price: 1.5 })] }]);
  const { book } = applyAgentMenu(squareBook(), shelf);
  const extras = boardDrinks(book).find((drink) => drink.square === 'EXTRAS');
  assert.equal(extras?.section, 'food');
  assert.equal(extras?.id, 'menu-extras');
  assert.equal(extras?.variations.by, 'pick');
  assert.deepEqual(
    extras?.variations.by === 'pick' ? extras.variations.picks.map((pick) => pick.square) : [],
    ['Sausages', 'Eggs'],
  );
});

test('reads only a version 1 menu, and every item named', () => {
  assert.equal(parseAgentMenu(null), null);
  assert.equal(parseAgentMenu({ ...LIVE, version: 2 }), null);
  assert.equal(parseAgentMenu({ ...LIVE, sections: [{ name: 'x', items: [{ name: '' }] }] }), null);
  const parsed = parseAgentMenu(JSON.parse(JSON.stringify({ ...LIVE, extra_field: true })));
  assert.deepEqual(parsed, LIVE);
});

test('sections named in both languages, as the agent sends them, put each item where the menu page does', () => {
  const book = toPriceBook(
    normalizeCatalog(
      [
        item('SQ-TT', 'Tropical Touch', [variation('tt-in', 'Sit In', 650), variation('tt-out', 'Takeaway', 650)]),
        item('SQ-GM', 'Green Machine', [variation('gm-in', 'Sit In', 650), variation('gm-out', 'Takeaway', 650)]),
        item('SQ-GT', 'Green Tea', [variation('gt', 'Regular', 250)]),
        item('SQ-CH', 'Chamomile / Manzanilla', [variation('ch', 'Regular', 250)]),
        item('SQ-ESP', 'Espresso - Single Shot', [variation('esp', 'Regular', 240)]),
        item('SQ-CC', 'Chocolate Croissant', [variation('cc', 'Regular', 330)]),
        item('SQ-ACAI', 'Acai Bowl / Bowl de Açaí', [variation('acai', 'Regular', 1100)]),
        item('SQ-BEER', 'Alhambra Reserva 1925', [variation('beer', 'Regular', 350)]),
        item('SQ-PUCH', 'Puchero', [variation('puch', '250g', 1500)]),
      ],
      LOCATION,
    ),
    '2026-12-20',
  );
  const menu = agentMenu([
    { name: 'Speciality / Especialidades', extras: false, items: [entry('Green Tea', { square_id: 'SQ-GT' })] },
    { name: 'Classics / Clásicos', extras: false, items: [entry('Espresso - Single Shot', { square_id: 'SQ-ESP' })] },
    { name: 'Tea / Té', extras: false, items: [entry('Chamomile / Manzanilla', { square_id: 'SQ-CH' })] },
    {
      name: 'Smoothies / Batidos',
      extras: false,
      items: [entry('Tropical Touch', { square_id: 'SQ-TT' }), entry('Green Machine', { square_id: 'SQ-GM' })],
    },
    { name: 'Bakery / Panadería', extras: false, items: [entry('Chocolate Croissant', { square_id: 'SQ-CC' })] },
    { name: 'Alcohol / Alcohol', extras: false, items: [entry('Alhambra Reserva 1925', { square_id: 'SQ-BEER' })] },
    { name: 'Food / Comida', extras: false, items: [entry('Acai Bowl / Bowl de Açaí', { square_id: 'SQ-ACAI' })] },
    { name: 'Coffee Bags / Bolsas de Café', extras: false, items: [entry('Puchero', { square_id: 'SQ-PUCH' })] },
  ]);
  const board = boardDrinks(applyAgentMenu(book, menu).book);
  const sectionOf = (square: string) => board.find((drink) => drink.square === square)?.section;
  assert.equal(sectionOf('Tropical Touch'), 'smoothies');
  assert.equal(sectionOf('Green Machine'), 'smoothies');
  assert.equal(sectionOf('Green Tea'), 'speciality');
  // Tea is a drink, with a part of its own, not food.
  assert.equal(sectionOf('Chamomile / Manzanilla'), 'tea');
  assert.equal(groupOf('tea'), 'drinks');
  // The till's "Espresso - Single Shot" is the site's own Espresso, not a second item.
  assert.equal(sectionOf('Espresso'), 'coffee');
  assert.equal(sectionOf('Espresso - Single Shot'), undefined);
  assert.equal(sectionOf('Chocolate Croissant'), 'bakery');
  assert.equal(sectionOf('Alhambra Reserva 1925'), 'cold');
  assert.equal(sectionOf('Acai Bowl / Bowl de Açaí'), 'food');
  assert.equal(sectionOf('Puchero'), 'bags');
  // An item named in both languages reads in each.
  assert.deepEqual(board.find((drink) => drink.square === 'Acai Bowl / Bowl de Açaí')?.name, {
    en: 'Acai Bowl',
    es: 'Bowl de Açaí',
  });
});

test('a coffee bag opens on its smallest size, whatever order Square keeps them in', () => {
  const book = toPriceBook(
    normalizeCatalog(
      [item('SQ-COCO', 'Coco Brew', [variation('kg', '1kg', 3500), variation('small', '200g', 1500)])],
      LOCATION,
    ),
    '2026-12-22',
  );
  const menu = agentMenu([
    {
      name: 'Coffee Bags / Bolsas de Café',
      extras: false,
      items: [
        entry('Coco Brew', { square_id: 'SQ-COCO', price: 35, price_label: '1kg', variants: [{ name: '200g', price: 15 }] }),
      ],
    },
  ]);
  const followed = applyAgentMenu(book, menu).book;
  const [bag] = boardDrinks(followed);
  assert.ok(bag.variations.by === 'pick');
  assert.deepEqual(bag.variations.picks.map((pick) => pick.square), ['200g', '1kg']);
  const price = composePrice(bag, followed.items[0], initialChoice(bag, followed.items[0]));
  assert.equal(price.variationId, 'small');
  assert.equal(price.unitCents, 1500);
});

test('the order page runs cheapest first, the agent’s order between equals, no price last', () => {
  const book = {
    ...EMPTY_PRICE_BOOK,
    items: [
      ['Flat White', [480, 380], 0],
      ['Latte', [400], 1],
      ['Cortado', [300], 3],
      ['Cappuccino', [300], 2],
      ['Mocha', [0], 4],
    ].map(([name, cents, order]) => ({
      id: name as string,
      name: name as string,
      key: (name as string).toLowerCase(),
      categoryName: 'Classics',
      categoryKey: 'classics',
      soldOut: false,
      variations: (cents as number[]).map((c, i) => ({ id: `${name}-${i}`, name: `${i}`, key: `${i}`, cents: c, soldOut: false })),
      groups: [],
      listing: { order: order as number, section: 'Classics', name: name as string, description: null, featured: false, photo: null },
    })),
  };
  const squares = ['Mocha', 'Americano', 'Flat White', 'Latte', 'Cortado', 'Cappuccino'];
  const drinks = squares.map((square) => DRINKS.find((drink) => drink.square === square)!);
  const sorted = cheapestFirst(drinks, indexPriceBook(book));
  assert.deepEqual(sorted.slice(0, 4).map((drink) => drink.square), ['Cappuccino', 'Cortado', 'Flat White', 'Latte']);
  assert.deepEqual(new Set(sorted.slice(4).map((drink) => drink.square)), new Set(['Mocha', 'Americano']));
  // Without any prices the board keeps its own order.
  assert.deepEqual(cheapestFirst(drinks, new Map()), drinks);
});

test('the website sells one espresso: the till\'s double, at its price, as "Espresso"', () => {
  const book = toPriceBook(
    normalizeCatalog(
      [
        item('SQ-ESP', 'Espresso - Single Shot', [variation('esp', 'Regular', 200)]),
        item('SQ-DBL', 'Double Espresso', [variation('dbl', 'Regular', 240)]),
        item('SQ-FW', 'Flat White', [variation('fw-hot', 'Hot', 380)]),
      ],
      LOCATION,
    ),
    '2026-12-22',
  );
  const menu = agentMenu([
    {
      name: 'Classics / Clásicos',
      extras: false,
      items: [
        entry('Espresso - Single Shot', { square_id: 'SQ-ESP' }),
        entry('Double Espresso', { square_id: 'SQ-DBL' }),
        entry('Flat White', { square_id: 'SQ-FW' }),
      ],
    },
  ]);

  const site = applyAgentMenu(forWebsiteBook(book), forWebsite(menu)).book;
  const board = websiteDrinks(site);
  assert.deepEqual(board.map((drink) => drink.id).sort(), ['espresso', 'flat-white']);
  const espresso = board.find((drink) => drink.id === 'espresso')!;
  assert.deepEqual(espresso.name, { en: 'Espresso', es: 'Espresso' });
  assert.deepEqual(espresso.serves, ['takeaway']);
  const priced = indexPriceBook(site).get('espresso');
  assert.equal(priced?.id, 'SQ-DBL');
  // What checkout is sent, and so charges: the double's own variation.
  assert.equal(priced?.variations[0].id, 'dbl');
  assert.equal(priced?.variations[0].cents, 240);

  // The café's screens are not the website: they keep both.
  const screen = boardDrinks(applyAgentMenu(book, menu).book).map((drink) => drink.id);
  assert.ok(screen.includes('double-espresso') && screen.includes('espresso'));

  // Without the agent the site's own board leaves the double off too.
  assert.ok(!websiteDrinks(EMPTY_PRICE_BOOK).some((drink) => drink.id === 'double-espresso'));
  assert.ok(websiteDrinks(EMPTY_PRICE_BOOK).some((drink) => drink.id === 'espresso'));
});

test('breakfast opens with the till\'s bread on, and waits for both of its two choices', () => {
  const list = (id: string, name: string, modifiers: Array<[string, string, number]>) => ({
    type: 'MODIFIER_LIST',
    id,
    presentAtAllLocations: true,
    modifierListData: {
      name,
      modifiers: modifiers.map(([mid, label, amount]) => ({
        type: 'MODIFIER',
        id: mid,
        modifierData: { name: label, priceMoney: { amount: BigInt(amount), currency: 'EUR' } },
      })),
    },
  });
  const breakfast = item('SQ-B', 'BREAKFAST', [variation('b', 'Normal', 500)]) as Square.CatalogObject.Item;
  breakfast.itemData!.modifierListInfo = [
    { modifierListId: 'TWO', minSelectedModifiers: 2, maxSelectedModifiers: 2, enabled: true },
    { modifierListId: 'EXTRAS', enabled: true, modifierOverrides: [{ modifierId: 'bread', onByDefault: true }] },
  ];
  const book = toPriceBook(
    normalizeCatalog(
      [
        list('TWO', 'BREAKFAST ONLY 2 | SOLO 2', [['egg', 'EGGS (Huevos)', 0], ['beans', 'BEANS (Alubias)', 0]]),
        list('EXTRAS', 'Breakfast Extras', [['bacon', 'Bacon (Beicon)', 150], ['bread', 'Bread (Pan)', 0]]),
        breakfast,
      ] as Square.CatalogObject[],
      LOCATION,
    ),
    '2026-12-30',
  );
  const site = applyAgentMenu(book, forWebsite(agentMenu([{ name: 'Food', extras: false, items: [entry('BREAKFAST', { square_id: 'SQ-B', price: 5 })] }]))).book;
  const [drink] = websiteDrinks(site);
  const priced = site.items[0];
  // Worded for a customer, as the printed menu is, not as the till is for staff.
  assert.deepEqual(drink.name, { en: 'Build your own Irish breakfast', es: 'Monta tu desayuno irlandés' });
  assert.equal(drink.description.en, 'Choose your favourite breakfast items and build it your way (toast included).');
  assert.deepEqual(drink.options.map((option) => option.label.en), ['Choose any 2 items', 'Each additional item']);
  const opened = initialChoice(drink, priced);
  assert.deepEqual(opened.options, { 'Breakfast Extras': ['Bread (Pan)'] });
  assert.equal(stillToChoose(drink, priced, opened), 2);
  assert.equal(toCartLine(drink, priced, opened, 'en', null), null);

  const two = 'BREAKFAST ONLY 2 | SOLO 2';
  const chosen = { ...opened, options: { 'Breakfast Extras': ['Bread (Pan)', 'Bacon (Beicon)'], [two]: ['EGGS (Huevos)', 'BEANS (Alubias)'] } };
  assert.equal(stillToChoose(drink, priced, chosen), 0);
  const line = toCartLine(drink, priced, chosen, 'en', null);
  assert.deepEqual(line?.modifierIds.sort(), ['bacon', 'beans', 'bread', 'egg']);
  assert.equal(line?.unitPriceCents, 650);
  assert.deepEqual(line?.modifierNames, ['Eggs', 'Beans', 'Bread', 'Bacon']);
});

test('a drink changed before the prices arrive still gets its default milk, and a cleared list stays cleared', () => {
  const latte = DRINKS.find((drink) => drink.id === 'latte')!;
  const group = (name: string, min: number, modifier: string) => ({
    id: name, name, key: name.toLowerCase(), required: min > 0, minSelected: min, maxSelected: min || 99,
    modifiers: [{ id: modifier, name: modifier, key: modifier.toLowerCase(), cents: 0, onByDefault: min === 0 ? (true as const) : undefined }],
  });
  const priced = {
    id: 'SQ-LATTE', name: 'Latte', key: 'latte', categoryName: 'Classics', categoryKey: 'classics', soldOut: false,
    variations: [{ id: 'v', name: 'Hot', key: 'hot', cents: 400, soldOut: false }],
    groups: [group('Milk', 1, 'Whole'), group('Syrup', 0, 'Vanilla')],
  };
  const early = { ...initialChoice(latte, undefined), quantity: 3, options: { Syrup: [] } };
  const later = withDefaults(latte, priced, early);
  assert.equal(later.quantity, 3);
  assert.deepEqual(later.options, { Milk: ['Whole'], Syrup: [] });
  assert.equal(stillToChoose(latte, priced, later), 0);
});

/** A book of the agent's food and cold drinks, each [name, cents, section, description, option list]. */
function cafeBook() {
  const toppings = ['Tomato / Tomate', 'Avocado / Aguacate', 'Egg / Huevo', 'Ham / Jamón', 'Cheese / Queso'];
  const rows: Array<[string, number, string, string?]> = [
    ['Chia Deal', 1500, 'Deals / Ofertas', 'Any 3 chia puddings for €15.'],
    ['Chia Fruit Parfait', 550, 'Food / Comida'],
    ['Biscoff Crunch', 750, 'Pancakes & Crêpes / Tortitas y Crepes'],
    ['Bacon Sambo', 500, 'Sambos / Toasties'],
    ['Soup', 100, 'Food / Comida'],
    ['Tostada – Avocado & Eggs', 550, 'Food / Comida', 'Avocado, eggs & olive oil.'],
    ['Tostada – Classic with Jamón', 450, 'Food / Comida', 'Tomato, olive oil & jamón serrano.'],
    ['BREAKFAST', 500, 'Food / Comida'],
    ['Acai Bowl / Bowl de Açaí', 1100, 'Food / Comida'],
    ['Corona', 150, 'Alcohol / Alcohol'],
    ['Water', 200, 'Cold Drinks / Bebidas Frías'],
    ['Fresh Orange Juice', 380, 'Cold Drinks / Bebidas Frías'],
  ];
  return {
    ...EMPTY_PRICE_BOOK,
    listed: rows.map(([name]) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')),
    items: rows.map(([name, cents, section, description = null], order) => ({
      id: name,
      name,
      key: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      categoryName: section,
      categoryKey: section.toLowerCase(),
      soldOut: false,
      variations: [{ id: `${name}-v`, name: 'Regular', key: 'regular', cents, soldOut: false }],
      groups: name.startsWith('Tostada')
        ? [{
            id: 'tt', name: 'Tostada Toppings', key: 'tostada toppings', required: false, minSelected: 0, maxSelected: 99,
            modifiers: toppings.map((topping) => ({ id: topping, name: topping, key: topping.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), cents: 100 })),
          }]
        : [],
      listing: {
        order, section, name, description: description ?? null, featured: false, photo: null,
        ...(name === 'Chia Fruit Parfait' ? { ways: ['Strawberry', 'Mango', 'Blackberry'] } : {}),
      },
    })),
  };
}

test('/order: food in the owner’s order; orange juice first and alcohol last among the cold drinks', () => {
  const book = cafeBook();
  const names = (section: string) =>
    inOrderPageOrder(websiteDrinks(book).filter((drink) => drink.section === section), indexPriceBook(book)).map((drink) => drink.square);
  assert.deepEqual(names('food'), [
    'Acai Bowl / Bowl de Açaí', 'BREAKFAST', 'Tostada – Classic with Jamón', 'Tostada – Avocado & Eggs',
    'Bacon Sambo', 'Biscoff Crunch', 'Chia Fruit Parfait', 'Chia Deal', 'Soup',
  ]);
  assert.deepEqual(names('cold'), ['Fresh Orange Juice', 'Water', 'Corona']);
});

test('a tostada offers only the toppings it doesn’t come with', () => {
  const book = cafeBook();
  const offered = (square: string) => {
    const drink = websiteDrinks(book).find((entry) => entry.square === square)!;
    return resolveOptions(drink, indexPriceBook(book).get(drink.square.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
      .flatMap(({ group }) => group.modifiers.map((modifier) => modifier.name.split(' / ')[0]));
  };
  assert.deepEqual(offered('Tostada – Avocado & Eggs'), ['Tomato', 'Ham', 'Cheese']);
  assert.deepEqual(offered('Tostada – Classic with Jamón'), ['Avocado', 'Egg', 'Cheese']);
});

test('the chia deal is ordered once all three are chosen from the agent’s flavours, and the counter is told which', () => {
  const book = cafeBook();
  const deal = websiteDrinks(book).find((drink) => drink.square === 'Chia Deal')!;
  const item = indexPriceBook(book).get('chia deal');
  assert.deepEqual(deal.mix!.types.map((type) => type.name.es), ['Fresa', 'Mango', 'Mora']);
  const empty = initialChoice(deal, item);
  assert.equal(stillToChoose(deal, item, empty), 3);
  const two = { ...empty, mix: { strawberry: 2 } };
  assert.equal(stillToChoose(deal, item, two), 1);
  assert.equal(toCartLine(deal, item, two, 'en', null), null);
  const line = toCartLine(deal, item, { ...empty, mix: { strawberry: 2, blackberry: 1 } }, 'en', null)!;
  assert.deepEqual(line.modifierNames, ['2 × Strawberry', '1 × Blackberry']);
  assert.equal(line.note, '2 × Fresa, 1 × Mora');
  assert.equal(line.unitPriceCents, 1500);
  assert.deepEqual(line.modifierIds, []);
});

test('the agent’s flavours ride along with the price', () => {
  const menu = parseAgentMenu({
    version: 1, business: { id: 1, name: 'x', currency: 'EUR' }, source: 'custom', generated_at: '2026-12-31T00:00:00Z',
    sections: [{ name: 'Food', items: [{ name: 'Flat White', price: 5, price_label: 'Hot', variants: [{ name: 'Iced', price: 5 }] }] }],
  });
  assert.deepEqual(applyAgentMenu(squareBook(), menu).book.items[0].listing?.ways, ['Hot', 'Iced']);
});
