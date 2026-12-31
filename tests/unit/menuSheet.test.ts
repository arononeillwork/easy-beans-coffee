import test from 'node:test';
import assert from 'node:assert/strict';
import { forWebsite, parseAgentMenu } from '@/features/menu/agentMenu';
import { EMPTY_PRICE_BOOK } from '@/features/menu/priceBook';
import { markKey, marksFor, marksFromNames } from '@/features/menu/sheet/marks';
import { bilingual, menuSheets, type Sheet } from '@/features/menu/sheet/menuSheet';

/**
 * The menu page (/menu) is drawn from the Business Agent's menu feed, the same
 * one /order reads. What must never break:
 *   - each of the agent's sections lands on its part of the page, and one the
 *     page doesn't know still shows, under its own name
 *   - what the owner left off the website, and names the site hides, stay off
 *   - extras lists become the milk and syrup boxes, and one kept for a single
 *     item ("Milk (Americano)") is that item's line, not another box
 *   - the allergen dots are the agent's once it has them, the printed menu's
 *     until then
 *   - each part lists its items cheapest first
 *   - no boosts box, and one espresso: the till's double, at its price, called "Espresso"
 *   - tea sits under the specialties, the chia deal under the chia
 *   - breakfast shows what Square lets you choose, and what the extras cost
 */

const feed = {
  version: 1,
  business: { id: 1, name: 'Easy Beans Coffee', currency: 'EUR' },
  source: 'square',
  generated_at: '2026-12-19T09:00:00Z',
  sections: [
    {
      name: 'Classics / Clásicos',
      items: [
        { name: 'Flat White', price: 3.2, price_label: 'Hot', variants: [{ name: 'Iced', price: 3.6 }] },
        { name: 'Americano', price: 2.5 },
        { name: 'Test Latte', price: 1 },
        { name: 'Mocha', price: null },
        { name: 'Espresso - Single Shot', price: 2 },
        { name: 'Double Espresso', price: 2.4 },
      ],
    },
    { name: 'Smoothies / Batidos', items: [{ name: 'Gym Nut', price: 6.5 }, { name: 'Berry Blast', price: 6 }] },
    { name: 'Fresh bakes / Bollería', items: [{ name: 'Croissant', price: 1.9 }, { name: 'Almond Croissant', price: 2.8, allergens: ['Gluten', 'Frutos secos'] }] },
    { name: 'Cake / Tarta', items: [{ name: 'Apple Crumble Cheesecake', price: 4.9 }] },
    { name: 'Food / Comida', items: [{ name: 'BREAKFAST', price: 5, square_id: 'SQ-B' }, { name: 'Chia Fruit Parfait', price: 5.5 }, { name: 'Granola Yogurt Pot', price: 5.5 }, { name: 'Soup', price: 7 }] },
    { name: 'Deals / Ofertas', items: [{ name: 'Chia Deal', price: 15, description: 'Any 3 chia puddings for €15.' }] },
    { name: 'Speciality / Especialidades', items: [{ name: 'Matcha Latte', price: 5.5 }] },
    { name: 'Sambos / Toasties', items: [{ name: 'Ham And Cheese Sambo', price: 4.5 }, { name: 'Bacon And Egg Sambo', price: 6 }] },
    { name: 'Tea / Té', items: [{ name: "Barry's Tea", price: 2.5 }, { name: 'Chamomile / Manzanilla', price: 2.5 }] },
    { name: 'Tostadas', items: [{ name: 'Tostada – Spanish Classic', price: 4.5 }, { name: 'Tostada – Avocado & Eggs', price: 6, on_website: false }] },
    { name: 'Coffee bags', items: [{ name: 'House blend 250g', price: 12 }] },
    { name: 'Weekend Specials / Especiales', items: [{ name: 'Pumpkin Bread', price: 3 }] },
    {
      name: 'Extras',
      extras: true,
      items: [
        { name: 'Milk / Leche', price: 0.4, description: 'Oat / Avena, Almond / Almendra' },
        { name: 'Syrup / Sirope', price: 0.5, description: 'Vanilla / Vainilla, Caramel' },
        { name: 'Milk / Leche (Americano)', price: 0.2 },
        { name: 'Extra Shot', price: 0.6 },
        { name: 'Tostada Toppings', price: 0.5, description: 'Tomato / Tomate, Egg / Huevo' },
        { name: 'Add egg / Añadir huevo', price: 1, description: 'Add egg / Añadir huevo' },
        { name: 'Breakfast Extras', price: 0, description: 'Sausages (Salchichas), Bread (Pan)' },
        { name: 'Boosts / Extras', price: 1.5, description: 'Spirulina / Espirulina, Vanilla Protein / Proteína de Vainilla' },
      ],
    },
  ],
};

const sheets = menuSheets({
  menu: forWebsite(parseAgentMenu(feed)),
  book: EMPTY_PRICE_BOOK,
  hidden: (name) => /^test\b/i.test(name),
});

const block = (all: Sheet[], id: string) => all.flatMap((sheet) => sheet.blocks).find((b) => b.id === id);
const itemNames = (all: Sheet[], id: string) => block(all, id)?.items.map((item) => item.name.en);
const item = (id: string, name: string) => block(sheets, id)!.items.find((entry) => entry.name.en === name)!;

test('each section lands on its part of the page, in the page’s order', () => {
  assert.deepEqual(
    sheets.map((sheet) => sheet.id),
    ['drinks', 'blend', 'food', 'tostadas'],
  );
  assert.deepEqual(itemNames(sheets, 'classics'), ['Espresso', 'Americano', 'Flat White', 'Mocha']);
  assert.deepEqual(itemNames(sheets, 'bakes'), ['Croissant', 'Almond Croissant']);
  // "Tostada – " is the block's title, not each line's.
  assert.deepEqual(itemNames(sheets, 'tostadas'), ['Spanish Classic']);
});

test('each part lists its items cheapest first, the agent’s order at the same price, no price last', () => {
  // The agent has Flat White first and the espressos last.
  assert.deepEqual(itemNames(sheets, 'classics'), ['Espresso', 'Americano', 'Flat White', 'Mocha']);
  assert.deepEqual(itemNames(sheets, 'smoothies'), ['Berry Blast', 'Gym Nut']);
  assert.deepEqual(itemNames(sheets, 'toasties'), ['Ham & Cheese', 'Bacon & Egg']);
});

test('one espresso: the till’s double at its price, called "Espresso" in both languages', () => {
  assert.equal(itemNames(sheets, 'classics')!.filter((name) => /espresso/i.test(name)).length, 1);
  assert.deepEqual(block(sheets, 'classics')!.items[0].name, { en: 'Espresso', es: 'Espresso' });
  assert.equal(item('classics', 'Espresso').hot, 240);
});

test('no boosts on this page: the smoothies alone, under their own name', () => {
  assert.deepEqual(block(sheets, 'smoothies')!.title, { en: 'Smoothies', es: 'Batidos' });
  assert.deepEqual(block(sheets, 'smoothies')!.groups, []);
  const titles = sheets.flatMap((sheet) => sheet.blocks).flatMap((b) => [...b.groups, ...b.addOns].map((group) => group.title.en));
  assert.ok(!titles.some((title) => /boost|extras/i.test(title)), titles.join(', '));
});

test('a section the page doesn’t know still shows, under its own name', () => {
  const extra = block(sheets, 'section-weekend-specials');
  assert.ok(extra);
  assert.deepEqual(extra.title, { en: 'Weekend Specials', es: 'Especiales' });
  assert.deepEqual(extra.items.map((item) => item.name.en), ['Pumpkin Bread']);
});

test('the toasties are a list like the smoothies’, named without "Sambo"', () => {
  const toasties = block(sheets, 'toasties')!;
  assert.equal(toasties.layout, 'list');
  assert.equal(block(sheets, 'smoothies')!.layout, 'list');
  assert.deepEqual(toasties.items.map((item) => item.name.en), ['Ham & Cheese', 'Bacon & Egg']);
});

test('the teas come straight after the specialties, drawn the same way', () => {
  const tea = block(sheets, 'tea')!;
  assert.equal(tea.layout, block(sheets, 'speciality')!.layout);
  const drinks = sheets.find((sheet) => sheet.id === 'drinks')!.blocks.map((entry) => entry.id);
  assert.equal(drinks.indexOf('tea'), drinks.indexOf('speciality') + 1);
  assert.equal(tea.items[0].hot, 250);
  assert.deepEqual(tea.title, { en: 'Tea', es: 'Té' });
  assert.deepEqual(tea.items.map((item) => item.name.es), ["Té irlandés (Barry's)", 'Manzanilla']);
  assert.equal(tea.items[0].name.en, "Irish Tea (Barry's)");
  // Teas are only served hot, so their table has no iced column.
  assert.equal(tea.hotOnly, true);
  assert.equal(block(sheets, 'speciality')!.hotOnly, undefined);
});

test('the cheesecake and the granola pot stay off this page only', () => {
  assert.deepEqual(itemNames(sheets, 'bakes'), ['Croissant', 'Almond Croissant']);
  assert.ok(!itemNames(sheets, 'kitchen')!.includes('Granola Yogurt Pot'));
});

test('the chia deal is straight under the chia, not a deal of its own', () => {
  assert.deepEqual(itemNames(sheets, 'kitchen'), ['Chia Fruit Parfait', 'Chia Deal', 'Soup']);
  assert.equal(block(sheets, 'deals'), undefined);
});

test('the tostadas: toppings but no separate egg, on fresh sourdough; no line on the toasties', () => {
  assert.deepEqual(block(sheets, 'tostadas')!.addOns.map((group) => group.title.en), ['Extra toppings']);
  assert.match(block(sheets, 'tostadas')!.note!.en, /fresh sourdough bread/);
  assert.equal(block(sheets, 'toasties')!.note, null);
});

test('breakfast: Square’s two to choose, then the extras at Square’s prices', () => {
  const modifier = (id: string, name: string, cents: number) => ({ id, name, key: name.toLowerCase(), cents });
  const book = {
    ...EMPTY_PRICE_BOOK,
    items: [
      {
        id: 'SQ-B', name: 'BREAKFAST', key: 'breakfast', categoryName: 'Food', categoryKey: 'food', soldOut: false,
        variations: [{ id: 'v', name: 'Normal', key: 'normal', cents: 500, soldOut: false }],
        groups: [
          { id: 'g1', name: 'BREAKFAST ONLY 2 | SOLO 2', key: 'breakfast only 2 | solo 2', required: true, minSelected: 2, maxSelected: 2,
            modifiers: [modifier('m1', 'HASH BROWN (Tortita de patata)', 0), modifier('m2', 'EGGS (Huevos)', 0)] },
          { id: 'g2', name: 'Breakfast Extras', key: 'breakfast extras', required: false, minSelected: 0, maxSelected: 99,
            modifiers: [modifier('m3', 'Sausages (Salchichas)', 150), modifier('m4', 'Bread (Pan)', 0)] },
        ],
      },
    ],
  };
  const breakfast = block(menuSheets({ menu: forWebsite(parseAgentMenu(feed)), book }), 'breakfast')!;
  assert.equal(breakfast.layout, 'rows');
  assert.equal(breakfast.noPhotos, true);
  assert.equal(breakfast.items[0].name.en, 'Build your own Irish breakfast');
  assert.match(breakfast.items[0].description!.es, /^Elige lo que más te guste/);
  assert.equal(breakfast.items[0].prices[0].cents, 500);
  const [choose, extras] = breakfast.addOns;
  assert.equal(choose.title.en, 'Choose any 2 items');
  assert.deepEqual(choose.options.map((option) => option.name), [{ en: 'Hash brown', es: 'Tortita de patata' }, { en: 'Eggs', es: 'Huevos' }]);
  assert.deepEqual(extras.options.map((option) => [option.name.en, option.cents]), [['Sausages', 150], ['Bread', 0]]);
});

test('breakfast says the toast is included once, in its description; the chia deal is marked dairy', () => {
  const modifiers = ['BACON (Beicon)', 'BEANS (Alubias)'].map((name, i) => ({ id: `${i}`, name, key: name.toLowerCase(), cents: 0 }));
  const book = {
    ...EMPTY_PRICE_BOOK,
    items: [
      {
        id: 'SQ-B', name: 'BREAKFAST', key: 'breakfast', categoryName: 'Food', categoryKey: 'food', soldOut: false, variations: [],
        groups: [{ id: 'g', name: 'ONLY 2', key: 'only 2', required: true, minSelected: 2, maxSelected: 2, modifiers }],
      },
    ],
  };
  const breakfast = block(menuSheets({ menu: forWebsite(parseAgentMenu(feed)), book }), 'breakfast')!;
  const [choose] = breakfast.addOns;
  assert.equal(choose.options.at(-1)!.name.en, 'Beans');
  assert.equal(JSON.stringify(breakfast).split('(toast included)').length - 1, 1);
  assert.equal(JSON.stringify(breakfast).split('(tostada incluida)').length - 1, 1);
  assert.deepEqual(item('kitchen', 'Chia Deal').marks, ['milk']);
});

test('the açaí bowl shows Square’s toppings and sauces when the agent sends no lists', () => {
  const list = (name: string, options: string[]) => ({
    id: name, name, key: name.toLowerCase(), required: false, minSelected: 0, maxSelected: 99,
    modifiers: options.map((option) => ({ id: option, name: option, key: option.toLowerCase(), cents: 0 })),
  });
  const acaiFeed = { ...feed, sections: [{ name: 'Food / Comida', items: [{ name: 'Acai Bowl / Bowl de Açaí', price: 11, square_id: 'SQ-A' }] }] };
  const book = {
    ...EMPTY_PRICE_BOOK,
    items: [
      {
        id: 'SQ-A', name: 'Acai Bowl', key: 'acai bowl', categoryName: 'Food', categoryKey: 'food', soldOut: false, variations: [],
        groups: [list('Toppings / Toppings', ['Kiwi / Kiwi', 'Banana / Plátano']), list('Sauces / Salsas', ['Biscoff / Biscoff']), list('Ice / Hielo', ['With ice'])],
      },
    ],
  };
  const acai = block(menuSheets({ menu: forWebsite(parseAgentMenu(acaiFeed)), book }), 'acai')!;
  assert.deepEqual(acai.groups.map((group) => group.title.es), ['Toppings', 'Salsas']);
  assert.deepEqual(acai.groups[0].options.map((option) => option.name.es), ['Kiwi', 'Plátano']);
});

test('what is off the website, hidden by name or the shop’s stays off', () => {
  const everything = sheets.flatMap((sheet) => sheet.blocks).flatMap((b) => b.items.map((item) => item.name.en));
  assert.ok(!everything.includes('Avocado & Eggs'), 'left off the website in the agent');
  assert.ok(!everything.includes('Test Latte'), 'a name the site hides');
  assert.ok(!everything.includes('House blend 250g'), 'coffee to take home is the shop’s');
});

test('prices: hot and iced in their columns, in cents', () => {
  const flatWhite = item('classics', 'Flat White');
  assert.equal(flatWhite.hot, 320);
  assert.equal(flatWhite.iced, 360);
  const americano = item('classics', 'Americano');
  assert.equal(americano.hot, 250);
  assert.equal(americano.iced, null);
});

test('extras lists are the boxes, and one kept for an item is that item’s line', () => {
  const boxes = block(sheets, 'drink-extras')!;
  assert.deepEqual(
    boxes.groups.map((group) => group.title.en),
    ['Choose your milk', 'Our syrups'],
  );
  assert.deepEqual(
    boxes.groups[0].options.map((option) => [option.name.es, option.cents]),
    [['Avena', 40], ['Almendra', 40]],
  );
  // Not a second milk box.
  assert.equal(boxes.groups.filter((group) => group.title.en === 'Choose your milk').length, 1);
  const americano = item('classics', 'Americano');
  assert.equal(americano.with?.cents, 20);
  assert.deepEqual(block(sheets, 'classics')!.addOns.map((group) => [group.title.en, group.cents]), [['Extra shot', 60]]);
});

test('allergen dots: the agent’s when it has them, the printed menu’s until then', () => {
  const [croissant, almond] = block(sheets, 'bakes')!.items;
  assert.deepEqual(croissant.marks, ['gluten', 'milk', 'egg']);
  assert.deepEqual(almond.marks, ['gluten', 'nuts']);
  assert.deepEqual(marksFor('Tostada – Spanish Classic'), ['gluten', 'vegan']);
  assert.deepEqual(marksFor('Pumpkin Bread'), []);
  // Names it can't place don't wipe out the printed list.
  assert.deepEqual(marksFor('Croissant', ['celery']), ['gluten', 'milk', 'egg']);
});

test('the agent’s allergen names, in either language, as it may send them', () => {
  assert.deepEqual(marksFromNames(['Leche', 'Huevos', 'Soja']), ['milk', 'egg', 'soy']);
  assert.deepEqual(marksFromNames(['Vegan', 'Cereals containing gluten']), ['gluten', 'vegan']);
  const parsed = (allergens: unknown) =>
    parseAgentMenu({ ...feed, sections: [{ name: 'Classics', items: [{ name: 'Latte', allergens }] }] })!.sections[0].items[0].allergens;
  assert.deepEqual(parsed('milk, soy'), ['milk', 'soy']);
  assert.deepEqual(parsed([{ name: 'Gluten' }, 'egg', '']), ['Gluten', 'egg']);
  assert.equal(parsed(null), undefined);
  assert.equal(parsed([]), undefined);
});

test('names: both languages from "English / Español", the printed menu’s key', () => {
  assert.deepEqual(bilingual('Speciality / Especialidades'), { en: 'Speciality', es: 'Especialidades' });
  assert.deepEqual(bilingual('Flat White'), { en: 'Flat White', es: 'Flat White' });
  assert.equal(markKey('Tostada – Avocado & Eggs'), 'avocado and eggs');
  assert.equal(markKey('Bacon & Egg Sambo'), 'bacon and egg');
});

test('without the agent’s menu the page still has the board’s drinks', () => {
  const fallback = menuSheets({ menu: null, book: EMPTY_PRICE_BOOK });
  assert.equal(fallback[0]?.id, 'drinks');
  assert.ok(itemNames(fallback, 'classics')?.includes('Flat White'));
});

test('the Extras section goes by its name when the agent sends it as an ordinary one', () => {
  const unmarked = {
    ...feed,
    sections: feed.sections.map((section) =>
      section.name === 'Extras' ? { ...section, extras: false, items: section.items.map((item) => ({ ...item, on_website: false })) } : section,
    ),
  };
  const drawn = menuSheets({ menu: forWebsite(parseAgentMenu(unmarked)), book: EMPTY_PRICE_BOOK, hidden: (name) => /^test\b/i.test(name) });
  assert.deepEqual(drawn, sheets);
});
