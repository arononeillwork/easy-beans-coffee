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
      ],
    },
    { name: 'Fresh bakes / Bollería', items: [{ name: 'Croissant', price: 1.9 }, { name: 'Almond Croissant', price: 2.8, allergens: ['Gluten', 'Frutos secos'] }] },
    { name: 'Cake / Tarta', items: [{ name: 'Apple Crumble Cheesecake', price: 4.9 }] },
    { name: 'Food / Comida', items: [{ name: 'Chia Fruit Parfait', price: 5.5 }, { name: 'Granola Yogurt Pot', price: 5.5 }] },
    { name: 'Sambos / Toasties', items: [{ name: 'Ham And Cheese Sambo', price: 4.5 }, { name: 'Bacon And Egg Sambo', price: 6 }] },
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
const itemNamed = (id: string, name: string) => block(sheets, id)!.items.find((item) => item.name.en === name)!;

test('each section lands on its part of the page, in the page’s order', () => {
  assert.deepEqual(
    sheets.map((sheet) => sheet.id),
    ['drinks', 'blend', 'food', 'tostadas'],
  );
  assert.deepEqual(itemNames(sheets, 'classics'), ['Americano', 'Flat White']);
  assert.deepEqual(itemNames(sheets, 'bakes'), ['Croissant', 'Almond Croissant']);
  // "Tostada – " is the block's title, not each line's.
  assert.deepEqual(itemNames(sheets, 'tostadas'), ['Spanish Classic']);
});

test('each part runs cheapest first, the dearest last', () => {
  const menu = parseAgentMenu({
    ...feed,
    sections: [
      {
        name: 'Classics / Clásicos',
        items: [
          { name: 'Latte', price: 4 },
          { name: 'Bumble Coffee', price_label: 'Iced', price: 6 },
          { name: 'Espresso', price: 2.4 },
          { name: 'Flat White', price: 3.8, price_label: 'Hot', variants: [{ name: 'Iced', price: 4.8 }] },
          { name: 'Not priced yet' },
          { name: 'Double Espresso', price: 2.4 },
        ],
      },
    ],
  });
  const ordered = menuSheets({ menu, book: EMPTY_PRICE_BOOK });
  // By the lowest price each is sold at; equal prices keep the agent's order; unpriced last.
  assert.deepEqual(itemNames(ordered, 'classics'), ['Espresso', 'Double Espresso', 'Flat White', 'Latte', 'Bumble Coffee', 'Not priced yet']);
});

test('a section the page doesn’t know still shows, under its own name', () => {
  const extra = block(sheets, 'section-weekend-specials');
  assert.ok(extra);
  assert.deepEqual(extra.title, { en: 'Weekend Specials', es: 'Especiales' });
  assert.deepEqual(extra.items.map((item) => item.name.en), ['Pumpkin Bread']);
});

test('the toasties are a list like the blend bar’s, named without "Sambo"', () => {
  const toasties = block(sheets, 'toasties')!;
  assert.equal(toasties.layout, 'list');
  assert.equal(block(sheets, 'smoothies')?.layout ?? 'list', 'list');
  assert.deepEqual(toasties.items.map((item) => item.name.en), ['Ham & Cheese', 'Bacon & Egg']);
});

test('the cheesecake and the granola pot stay off this page only', () => {
  assert.deepEqual(itemNames(sheets, 'bakes'), ['Croissant', 'Almond Croissant']);
  assert.deepEqual(itemNames(sheets, 'kitchen'), ['Chia Fruit Parfait']);
});

test('what is off the website, hidden by name or the shop’s stays off', () => {
  const everything = sheets.flatMap((sheet) => sheet.blocks).flatMap((b) => b.items.map((item) => item.name.en));
  assert.ok(!everything.includes('Avocado & Eggs'), 'left off the website in the agent');
  assert.ok(!everything.includes('Test Latte'), 'a name the site hides');
  assert.ok(!everything.includes('House blend 250g'), 'coffee to take home is the shop’s');
});

test('prices: hot and iced in their columns, in cents', () => {
  const flatWhite = itemNamed('classics', 'Flat White');
  assert.equal(flatWhite.hot, 320);
  assert.equal(flatWhite.iced, 360);
  const americano = itemNamed('classics', 'Americano');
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
  const americano = itemNamed('classics', 'Americano');
  assert.equal(americano.with?.cents, 20);
  assert.deepEqual(block(sheets, 'classics')!.addOns.map((group) => [group.title.en, group.cents]), [['Extra shot', 60]]);
});

test('allergen dots: the agent’s when it has them, the printed menu’s until then', () => {
  const [croissant, almond] = [itemNamed('bakes', 'Croissant'), itemNamed('bakes', 'Almond Croissant')];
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
