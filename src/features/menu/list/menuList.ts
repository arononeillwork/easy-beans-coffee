/**
 * The menu as a plain list: every category, every item, today's price.
 *
 * Built from exactly what the drink studio, the café TV and the home page read
 * — the price book (Square's catalog cut to what the Business Agent lists, at
 * the agent's prices; see server/square/priceCache) and the board it implies
 * (`boardDrinks`). Nothing here is a second copy of the menu: take an item off
 * in the agent and it leaves this list with everything else.
 *
 * The categories are the Business Agent's own — Speciality, Classics,
 * Pancakes & Crêpes… — in the agent's order, so the list reads like the menu
 * the owner keeps there. The items in each keep the board's order. When the
 * site is not following the agent (or Square couldn't be read) they fall back
 * to the site's sections.
 *
 * Pure, no server imports: the page builds it in the browser too, from the
 * same book the client fallback fetches.
 */

import { normalizeName } from '@/features/shop/retail';
import { boardDrinks } from '../agentMenu';
import { DRINKS, KNOWN_OPTIONS, SECTIONS } from '../drinks';
import {
  findVariation,
  indexPriceBook,
  type PriceBook,
  type PricedGroup,
  type PricedItem,
  type PricedVariation,
} from '../priceBook';
import type { Bilingual, Drink, OptionRef } from '../types';

/** What a row costs: the hot/iced pair side by side, or one number. */
export type ListPrice =
  | { kind: 'temp'; hot?: number; iced?: number }
  | { kind: 'one'; cents?: number };

/** One of an item's ways, priced on its own line (the tostadas, a 1kg bag). */
export interface ListChoice {
  name: Bilingual;
  cents?: number;
}

export interface ListRow {
  /** The board's id: the studio opens on it (`/order/collect?drink=<id>`). */
  id: string;
  name: Bilingual;
  /** One short line under the name. */
  note: Bilingual | null;
  price: ListPrice;
  /** Choices at one price, said in a line: "Coca-Cola · Fanta · Sprite". */
  options: Bilingual | null;
  /** Choices priced apart, a line each; the row itself then shows no price. */
  choices: ListChoice[] | null;
  soldOut: boolean;
  /**
   * An extra (oat milk, a syrup) rather than something to order: priced as an
   * addition, and not a link to the studio.
   */
  extra: boolean;
}

export interface ListCategory {
  /** Anchor for the category, e.g. "pancakes-crepes". */
  id: string;
  name: Bilingual;
  /** Some row is priced hot and iced apart, so the category heads the two columns. */
  tempColumns: boolean;
  rows: ListRow[];
}

const same = (value: string): Bilingual => ({ en: value, es: value });

/**
 * The agent's category names in Spanish. The agent keeps one name per
 * category, in English; anything not here shows as the agent writes it.
 */
const CATEGORY_NAMES: Array<[RegExp, Bilingual]> = [
  [/^classics?$/, { en: 'Classics', es: 'Clásicos' }],
  [/^coffees?$/, { en: 'Coffee', es: 'Café' }],
  [/^(speciality|specialty|specials?)$/, { en: 'Speciality', es: 'Especialidades' }],
  [/^smoothies?$/, { en: 'Smoothies', es: 'Batidos' }],
  [/^cold drinks?$/, { en: 'Cold drinks', es: 'Bebidas frías' }],
  [/^soft drinks?$/, { en: 'Soft drinks', es: 'Refrescos' }],
  [/^hot drinks?$/, { en: 'Hot drinks', es: 'Bebidas calientes' }],
  [/^(bakery|pastr(y|ies))$/, { en: 'Bakery', es: 'Bollería' }],
  [/^alcohol$/, { en: 'Alcohol', es: 'Alcohol' }],
  [/^beers?$/, { en: 'Beer', es: 'Cervezas' }],
  [/^food$/, { en: 'Food', es: 'Comida' }],
  [/^(coffee bags?|(coffee )?beans)$/, { en: 'Coffee bags', es: 'Café en bolsa' }],
  [/^pancakes? (&|and|y) crepes?$/, { en: 'Pancakes & crêpes', es: 'Tortitas y crepes' }],
  [/^(cakes?|sweet things|desserts?)$/, { en: 'Cakes', es: 'Tartas' }],
  [/^(breakfast|desayunos?)$/, { en: 'Breakfast', es: 'Desayunos' }],
  [/^(deals?|offers?)$/, { en: 'Deals', es: 'Ofertas' }],
];

function categoryName(agentName: string): Bilingual {
  const key = normalizeName(agentName);
  return CATEGORY_NAMES.find(([pattern]) => pattern.test(key))?.[1] ?? same(agentName);
}

function slug(value: string): string {
  return normalizeName(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'menu';
}

/** A real price, or nothing: Square's 0 means "not priced", not "free". */
const priced = (variation: PricedVariation | undefined) =>
  variation && variation.cents > 0 ? variation.cents : undefined;

function cheapest(item: PricedItem | undefined): number | undefined {
  const prices = item?.variations.map((v) => v.cents).filter((cents) => cents > 0) ?? [];
  return prices.length ? Math.min(...prices) : undefined;
}

/** A variation's name as the board names it (Fanta → Fanta Naranja), else Square's. */
function choiceName(drink: Drink, variationName: string): Bilingual {
  if (drink.variations.by === 'pick') {
    const pick = drink.variations.picks.find((entry) => normalizeName(entry.square) === normalizeName(variationName));
    if (pick) return pick.name;
  }
  return same(variationName);
}

const join = (names: Bilingual[]): Bilingual => ({
  en: names.map((name) => name.en).join(' · '),
  es: names.map((name) => name.es).join(' · '),
});

const CURATED = new Set(DRINKS.map((drink) => drink.id));

/**
 * The line under the name: the board's tagline for a drink the site has copy
 * for ("Small, strong, silky"); for one only the agent knows, the agent's own
 * description (its tagline would only be the section's blurb).
 */
function noteFor(drink: Drink): Bilingual | null {
  const note = CURATED.has(drink.id) ? drink.tagline : drink.description;
  return note.en.trim() || note.es.trim() ? note : null;
}

/**
 * A row's price(s), read along the axis the drink's variations declare — the
 * same reading as the café TV's board. Hot and iced stay apart; sit in and
 * takeaway are one price; an item sold several ways at one price is one price
 * with its ways listed, and at several prices a line per way.
 */
function priceRow(drink: Drink, item: PricedItem | undefined): Pick<ListRow, 'price' | 'options' | 'choices'> {
  const v = drink.variations;

  if (v.by === 'temp') {
    const hot = v.hot ? priced(findVariation(item, v.hot)) : undefined;
    const iced = v.iced ? priced(findVariation(item, v.iced)) : undefined;
    if (hot !== undefined || iced !== undefined) return { price: { kind: 'temp', hot, iced }, options: null, choices: null };
    // Neither temperature is named in Square: one price is safe to show, two
    // unnamed ones could put the iced price under hot.
    const one = item && item.variations.length === 1 ? cheapest(item) : undefined;
    return { price: { kind: 'one', cents: one }, options: null, choices: null };
  }

  if (v.by === 'serve') {
    const prices = [findVariation(item, v.sitIn), findVariation(item, v.takeaway)]
      .map(priced)
      .filter((cents): cents is number => cents !== undefined);
    return { price: { kind: 'one', cents: prices.length ? Math.min(...prices) : cheapest(item) }, options: null, choices: null };
  }

  // One way, or a shelf of them: what Square sells is the truth here, so a
  // flavour added in Square shows without a change to the site.
  const ways = item?.variations ?? [];
  if (ways.length > 1) {
    const prices = new Set(ways.map((way) => way.cents));
    const names = ways.map((way) => choiceName(drink, way.name));
    if (prices.size === 1) {
      return { price: { kind: 'one', cents: priced(ways[0]) }, options: join(names), choices: null };
    }
    return {
      price: { kind: 'one', cents: undefined },
      options: null,
      choices: ways.map((way, index) => ({ name: names[index], cents: priced(way) })),
    };
  }

  const cents = v.by === 'none' ? (priced(findVariation(item, v.name)) ?? cheapest(item)) : cheapest(item);
  // A shelf Square hasn't priced yet still says what's on it.
  const options = !item && v.by === 'pick' ? join(v.picks.map((pick) => pick.name)) : null;
  return { price: { kind: 'one', cents }, options, choices: null };
}

/**
 * A modifier's name in the page's language. Square names a few both ways,
 * "Avocado / Aguacate"; everything else is as Square names it.
 */
function modifierName(name: string): Bilingual {
  const both = /^(.+?)\s+\/\s+(.+)$/.exec(name.trim());
  return both ? { en: both[1], es: both[2] } : same(name.trim());
}

const SHARED = new Map(KNOWN_OPTIONS.map((ref) => [normalizeName(ref.square), ref]));

/** Square's names for a few lists, said better on a menu ("Extras" under Extras reads as a slip). */
const EXTRA_NAMES = new Map<string, Bilingual>([
  ['extras', { en: 'Toppings', es: 'Toppings' }],
  ['topping sauce', { en: 'Sauces', es: 'Salsas' }],
  ['tostada toppings', { en: 'On your tostada', es: 'Para tu tostada' }],
  ['breakfast extras', { en: 'Breakfast extras', es: 'Extras de desayuno' }],
]);

/**
 * The extras, from the modifier lists on the items listed: oat milk, a syrup,
 * an extra shot, a fruit purée. A list shows when something on it costs extra,
 * or when it is one of the café's shared lists (milk, at no extra cost); a
 * list that isn't served yet (cold foam) never does.
 */
function extrasCategory(entries: Array<{ drink: Drink; item: PricedItem | undefined }>): ListCategory | null {
  const refs = new Map<string, OptionRef>();
  for (const { drink } of entries) {
    for (const ref of drink.options) {
      const key = normalizeName(ref.square);
      if (!refs.has(key)) refs.set(key, ref);
    }
  }

  const groups = new Map<string, PricedGroup>();
  for (const { item } of entries) {
    for (const group of item?.groups ?? []) {
      if (!groups.has(group.key) && group.modifiers.length > 0) groups.set(group.key, group);
    }
  }

  const rows: ListRow[] = [];
  for (const group of groups.values()) {
    const ref = refs.get(group.key) ?? SHARED.get(group.key);
    if (ref?.comingSoon || SHARED.get(group.key)?.comingSoon || ref?.pair) continue;
    const anyPriced = group.modifiers.some((modifier) => modifier.cents > 0);
    if (!anyPriced && !SHARED.has(group.key)) continue;

    const names = group.modifiers.map((modifier) => modifierName(modifier.name));
    const prices = new Set(group.modifiers.map((modifier) => modifier.cents));
    const oneLine = prices.size === 1;
    rows.push({
      id: `extra-${slug(group.name)}`,
      name: EXTRA_NAMES.get(group.key) ?? ref?.label ?? same(group.name),
      note: null,
      price: { kind: 'one', cents: oneLine ? group.modifiers[0].cents : undefined },
      // "Extra shot: Extra Espresso Shot" says it twice.
      options: oneLine && names.length > 1 ? join(names) : null,
      choices: oneLine ? null : group.modifiers.map((modifier, index) => ({ name: names[index], cents: modifier.cents })),
      soldOut: false,
      extra: true,
    });
  }

  return rows.length ? { id: 'extras', name: { en: 'Extras', es: 'Extras' }, tempColumns: false, rows } : null;
}

/**
 * A line that every pastry shares ("From the counter") says nothing about any
 * of them on a list: a note on more than one row of a category is dropped.
 */
function withoutRepeatedNotes(rows: ListRow[]): ListRow[] {
  const seen = new Map<string, number>();
  for (const row of rows) if (row.note) seen.set(row.note.en, (seen.get(row.note.en) ?? 0) + 1);
  return rows.map((row) => (row.note && (seen.get(row.note.en) ?? 0) > 1 ? { ...row, note: null } : row));
}

/** The whole menu as a list, one category at a time, in the order the café reads it. */
export function buildMenuList(book: PriceBook): ListCategory[] {
  const byKey = indexPriceBook(book);
  const entries = boardDrinks(book).map((drink) => ({ drink, item: byKey.get(normalizeName(drink.square)) }));

  const categories = new Map<string, { category: ListCategory; rank: number }>();
  for (const { drink, item } of entries) {
    const agentSection = item?.listing?.section?.trim();
    const site = SECTIONS.findIndex((section) => section.id === drink.section);
    const key = agentSection ? `agent:${normalizeName(agentSection)}` : `site:${drink.section}`;
    // The agent's categories in the agent's order; the site's after them, in
    // its own. Bags of coffee are the shop's more than the menu's: last.
    const rank = (agentSection ? item!.listing!.order : 100_000 + site) + (drink.section === 'bags' ? 1_000_000 : 0);

    let entry = categories.get(key);
    if (!entry) {
      entry = {
        category: {
          id: '',
          name: agentSection ? categoryName(agentSection) : (SECTIONS[site]?.label ?? same(drink.section)),
          tempColumns: false,
          rows: [],
        },
        rank,
      };
      categories.set(key, entry);
    }
    entry.rank = Math.min(entry.rank, rank);
    const { category } = entry;

    const row: ListRow = {
      id: drink.id,
      name: drink.name,
      note: noteFor(drink),
      ...priceRow(drink, item),
      soldOut: item?.soldOut ?? false,
      extra: false,
    };
    if (row.price.kind === 'temp') category.tempColumns = true;
    category.rows.push(row);
  }

  const ids = new Set<string>(['extras']);
  const list: ListCategory[] = [...categories.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ category }) => {
      let id = slug(category.name.en);
      for (let n = 2; ids.has(id); n += 1) id = `${slug(category.name.en)}-${n}`;
      ids.add(id);
      return { ...category, id, rows: withoutRepeatedNotes(category.rows) };
    });

  const extras = extrasCategory(entries);
  return extras ? [...list, extras] : list;
}
