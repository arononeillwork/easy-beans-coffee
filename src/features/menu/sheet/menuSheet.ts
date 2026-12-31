/**
 * The menu page (/menu): the café's menu laid out the way its printed menu is
 * (Easy Beans Menu, Draft 42) — sheets of Drinks, Smoothies & Bakes, Food and
 * Tostadas; coffee as a hot/iced price table; bakes as photo cards; smoothies
 * with what's in them; the allergen dots on every item that has them. Each
 * part lists its items cheapest first ({@link byPrice}).
 *
 * What is on it is the Business Agent's, read the same way, from the same feed,
 * as the collection page (/order): the agent's menu feed with what the owner
 * ticked for the website (Menu → Website), less the counter-only entries the
 * site always hides (SQUARE_EXCLUDE_RULES). Its names, descriptions, photos and
 * prices are the agent's too, so a change on the agent's Menu page is here
 * within five minutes, with no deploy. Where an item lands is read off the
 * agent's section names ({@link BLOCKS}); a section this file doesn't know
 * still shows, under its own name, on the Food sheet.
 *
 * Square adds what only it knows: what's sold out, each extra's own price (the
 * agent keeps one price per extras list), and a photo when the agent has none.
 * Without the agent (not configured, or never reached) the page is drawn from
 * the same board /order shows: Square's catalog, else the site's own drinks.
 *
 * Plain data, no server imports, so it is unit-tested on its own.
 */

import { normalizeName } from '@/features/shop/retail';
import { websiteDrinks, type AgentMenu, type AgentMenuItem, type AgentMenuSection } from '../agentMenu';
import { baseArt, DRINKS } from '../drinks';
import { optionName as splitOption } from '../bilingual';
import { hasArt, resolveArt } from '../drinkArt';
import { itemKey, plainName, type PriceBook, type PricedItem } from '../priceBook';
import type { Bilingual, Drink } from '../types';
import { marksFor, type Mark } from './marks';

// ── What the page draws ──────────────────────────────────────────────────────

export type SheetId = 'drinks' | 'blend' | 'food' | 'tostadas';

/**
 * How a block is drawn: a hot/iced price `table` (coffee, tea), a `list` of names,
 * descriptions and prices (smoothies, cold drinks), photo `cards` (bakes,
 * toasties), `rows` with a photo on the left (pancakes, tostadas), a single-line
 * `band` (alcohol, deals), the açaí bowl's `feature`, or the `boxes` of extras
 * (milk, syrups).
 */
export type BlockLayout = 'table' | 'list' | 'cards' | 'rows' | 'band' | 'feature' | 'boxes';

export type Tone = 'rose' | 'matcha' | 'ink';

export interface SheetPrice {
  /** What this price is for ("Iced", "Mango"); null for the item's only price. */
  label: Bilingual | null;
  cents: number | null;
}

export interface SheetItem {
  id: string;
  name: Bilingual;
  description: Bilingual | null;
  /** Every way it's sold, in the agent's order: its price first, then its variants. */
  prices: SheetPrice[];
  /** For a hot/iced table. Unlabelled prices count as hot. */
  hot: number | null;
  iced: number | null;
  /** A Square photo address, or one of the site's own (/media/…); null: none. */
  photo: string | null;
  marks: Mark[];
  soldOut: boolean;
  /**
   * An extras list kept for this item alone ("Milk / Leche (Americano)"), shown
   * on its line: "With milk +€0.20".
   */
  with: { name: Bilingual; cents: number | null } | null;
}

export interface SheetOption {
  name: Bilingual;
  /** Its own price where Square has one, else the list's. */
  cents: number | null;
  marks: Mark[];
}

/** An extras list from the agent: the milks, the syrups, the açaí toppings. */
export interface OptionGroup {
  id: string;
  title: Bilingual;
  /** A line under the title: "Add to any smoothie". */
  note: Bilingual | null;
  /** The one price when every option costs the same; null when they differ or are free. */
  cents: number | null;
  options: SheetOption[];
  /** Said straight after the last option: "(toast included)". */
  after?: Bilingual;
  /** Part of the item's price rather than added to it: breakfast's "Choose any 2 items". */
  included?: true;
}

export interface SheetBlock {
  id: string;
  layout: BlockLayout;
  title: Bilingual;
  note: Bilingual | null;
  tone: Tone;
  items: SheetItem[];
  /** Lines under the items: "+ Extra shot €0.50", "+ Add egg €1". */
  addOns: OptionGroup[];
  /** Extras lists drawn with it: the açaí bowl's granola, toppings and sauces; the boxes. */
  groups: OptionGroup[];
  /** The "Can it!" card beside the milk and syrup boxes. */
  canIt?: boolean;
  /** A price table with the hot column alone: the teas. */
  hotOnly?: boolean;
  /** Rows without a photo, nor the plate that stands in for one: breakfast. */
  noPhotos?: boolean;
}

export interface Sheet {
  id: SheetId;
  title: Bilingual;
  blocks: SheetBlock[];
}

export const SHEET_TITLES: Record<SheetId, Bilingual> = {
  drinks: { en: 'Drinks', es: 'Bebidas' },
  blend: { en: 'Smoothies & Bakes', es: 'Batidos y bollería' },
  food: { en: 'Food', es: 'Comida' },
  tostadas: { en: 'Tostadas', es: 'Tostadas' },
};

const SHEET_ORDER: SheetId[] = ['drinks', 'blend', 'food', 'tostadas'];

// ── Where each of the agent's sections goes ──────────────────────────────────

interface BlockSpec {
  id: string;
  sheet: SheetId;
  layout: BlockLayout;
  title: Bilingual;
  note?: Bilingual;
  tone: Tone;
  /** The agent's sections whose items go here, by the English half of the name. */
  sections?: RegExp;
  /** Items taken here from whichever section the agent keeps them in, by name. */
  items?: RegExp;
  /** Dropped from an item's name here: "Tostada – Spanish Classic" is "Spanish Classic" under Tostadas. */
  trim?: RegExp;
  /** Items shown straight under the item they are an offer on, whatever they cost: the chia deal under the chia. */
  under?: { offer: RegExp; item: RegExp };
  /** Lists what Square makes the customer choose from as part of the price: breakfast's two. */
  choices?: { after: Bilingual };
  /** Extras lists (by the English half of their name) shown as lines under the items. */
  addOns?: RegExp;
  /** Extras lists drawn with the block: its boxes, or the açaí bowl's lists. */
  groups?: RegExp;
  canIt?: boolean;
  hotOnly?: boolean;
  noPhotos?: boolean;
}

/**
 * The page, in reading order. A section's name is matched without accents or
 * case, by its English half ("Classics / Clásicos" → "classics").
 */
const BLOCKS: BlockSpec[] = [
  {
    id: 'classics',
    sheet: 'drinks',
    layout: 'table',
    title: { en: 'Daily grind', es: 'Clásicos' },
    tone: 'rose',
    sections: /^(classics?|coffees?|cafes?|hot drinks?|daily grind|clasicos?|bebidas calientes)$/,
    addOns: /^extra shots?$/,
  },
  {
    id: 'speciality',
    sheet: 'drinks',
    layout: 'table',
    title: { en: 'Specialties', es: 'Especialidades' },
    tone: 'matcha',
    sections: /^(speciality|specialty|specialties|specials?|especialidad(es)?)$/,
  },
  {
    id: 'tea',
    sheet: 'drinks',
    // Under the specialties, drawn the same way: the owner's choice.
    layout: 'table',
    title: { en: 'Tea', es: 'Té' },
    tone: 'matcha',
    sections: /^(teas?|tes?|infusion(s|es)?)$/,
    hotOnly: true,
  },
  {
    id: 'drink-extras',
    sheet: 'drinks',
    layout: 'boxes',
    title: { en: 'Make it yours', es: 'A tu gusto' },
    tone: 'ink',
    groups: /^(milks?|syrups?)$/,
    canIt: true,
  },
  {
    id: 'cold',
    sheet: 'drinks',
    layout: 'list',
    title: { en: 'Cold drinks', es: 'Bebidas frías' },
    tone: 'matcha',
    sections: /^(cold drinks?|soft drinks?|drinks|bebidas( frias)?|refrescos|the fridge|la nevera|water)$/,
  },
  {
    id: 'alcohol',
    sheet: 'drinks',
    layout: 'band',
    title: { en: 'Alcohol', es: 'Alcohol' },
    tone: 'rose',
    sections: /^(alcohol|beers?|cervezas?|wines?|vinos?)$/,
  },
  {
    id: 'bakes',
    sheet: 'blend',
    layout: 'cards',
    title: { en: 'Fresh bakes', es: 'Bollería del día' },
    tone: 'rose',
    // The cakes too: one row of cards, as on the printed menu.
    sections:
      /^(bakery|(fresh )?bakes|pastr(y|ies)|bolleria|panaderia|pasteleria|viennoiserie|cakes?|tartas?|sweet things|dulces|desserts?|postres?)$/,
  },
  {
    id: 'smoothies',
    sheet: 'blend',
    layout: 'list',
    title: { en: 'Smoothies', es: 'Batidos' },
    tone: 'rose',
    sections: /^(smoothies?|batidos?|juices?|zumos?|blend bar)$/,
    // No boosts box (spirulina, protein): the owner's choice. They are still
    // added to a smoothie when ordering.
  },
  {
    id: 'breakfast',
    sheet: 'food',
    layout: 'rows',
    title: { en: 'Breakfast', es: 'Desayunos' },
    tone: 'matcha',
    sections: /^(breakfasts?|desayunos?)$/,
    // "BREAKFAST" or "Small Irish Breakfast", not the tea of that name or the breakfast deal.
    items: /^(build your own (irish )?)?breakfast$|^(small|large|full|big) (irish |english |full )?breakfast\b/,
    choices: { after: { en: '(toast included)', es: '(tostada incluida)' } },
    addOns: /^breakfast extras?$/,
    noPhotos: true,
  },
  {
    id: 'pancakes',
    sheet: 'food',
    layout: 'rows',
    title: { en: 'Crêpes & pancakes', es: 'Crepes y tortitas' },
    note: { en: 'Any flavour as crêpes or pancakes', es: 'Cualquier sabor, en crepes o en tortitas' },
    tone: 'matcha',
    sections: /(pancake|crepe|tortita)/,
  },
  {
    id: 'acai',
    sheet: 'food',
    layout: 'feature',
    title: { en: 'Açaí bowl', es: 'Bowl de açaí' },
    tone: 'rose',
    items: /\bacai\b/,
    groups: /^(granola|toppings?|sauces?)$/,
  },
  {
    id: 'kitchen',
    sheet: 'food',
    layout: 'rows',
    title: { en: 'From the kitchen', es: 'De la cocina' },
    tone: 'matcha',
    sections: /^(food|comida|kitchen|cocina|brunch)$/,
    items: /^chia (deal|offer)$/,
    under: { offer: /^chia (deal|offer)$/, item: /^chia\b/ },
  },
  {
    id: 'toasties',
    sheet: 'food',
    // A list like the smoothies', without photos: the owner's choice.
    layout: 'list',
    title: { en: 'Toasties', es: 'Sándwiches' },
    tone: 'matcha',
    sections: /^(sambos?|toasties?|sandwich(es)?|bocadillos?|sandwiches)$/,
    trim: /\s+sambo$/i,
  },
  {
    id: 'tostadas',
    sheet: 'tostadas',
    layout: 'rows',
    title: { en: 'Tostadas', es: 'Tostadas' },
    note: { en: 'All our tostadas are served on fresh sourdough bread', es: 'Todas nuestras tostadas, en pan fresco de masa madre' },
    tone: 'rose',
    sections: /^tostadas?$/,
    // Not the breakfast deal, which is a deal that comes with one.
    items: /^(tostadas?\b|eggs and toast\b)|\btostadas?$/,
    trim: /^tostadas?\s*[–—-]\s*/i,
    // Not the separate "Add egg" list: the owner's choice. Egg is one of the toppings.
    addOns: /^tostada toppings$/,
  },
  {
    id: 'deals',
    sheet: 'tostadas',
    layout: 'band',
    title: { en: 'Deals', es: 'Ofertas' },
    tone: 'rose',
    sections: /^(deals?|offers?|ofertas?|promos?)$/,
  },
];

/** Coffee to take home is the shop's (/shop), not the menu's. */
const NOT_ON_THE_MENU = /^((coffee )?bags?|(coffee )?beans|retail|cafe en (bolsa|grano)|bolsas?( de cafe)?)$/;

/**
 * Items the owner leaves off this page while they stay on sale, so still on
 * /order and the screens. By the English half of the name, without accents.
 */
const NOT_ON_THIS_PAGE = /^(apple crumble cheesecake|granola (yogurt |yoghurt )?pot)$/;

/** Where a section the page doesn't know goes, under its own name. */
const UNKNOWN_SHEET: SheetId = 'food';

// ── Reading the agent's words ────────────────────────────────────────────────

/**
 * The agent writes names in both languages as "English / Español" ("Speciality
 * / Especialidades", "Oat / Avena"); anything else is the same in both.
 */
export function bilingual(value: string): Bilingual {
  const parts = value.split(' / ').map((part) => part.trim());
  if (parts.length === 2 && parts[0] && parts[1]) return { en: parts[0], es: parts[1] };
  const trimmed = value.trim();
  return { en: trimmed, es: trimmed };
}

/** The extras lists as the page titles them; any other keeps the agent's name. */
const LIST_TITLES: Array<[RegExp, Bilingual, Bilingual?]> = [
  [/^milks?$/, { en: 'Choose your milk', es: 'Elige tu leche' }],
  [/^syrups?$/, { en: 'Our syrups', es: 'Nuestros siropes' }],
  [/^extra shots?$/, { en: 'Extra shot', es: 'Café extra' }],
  [/^granola$/, { en: 'Granola', es: 'Granola' }],
  [/^toppings?$/, { en: 'Toppings', es: 'Toppings' }],
  [/^sauces?$/, { en: 'Sauces', es: 'Salsas' }],
  [/^tostada toppings$/, { en: 'Extra toppings', es: 'Toppings extra' }],
  [/^breakfast extras?$/, { en: 'Each additional item', es: 'Cada extra' }],
];

/** A section's or list's name as the specs match it: its English half, plain. */
function matchKey(name: string | null): string {
  return normalizeName(bilingual(name ?? '').en).replace(/&/g, 'and').replace(/\s+/g, ' ');
}

const cents = (price: number | null | undefined) =>
  typeof price === 'number' && Number.isFinite(price) && price >= 0 ? Math.round(price * 100) : null;

const HOT = /^hot$|^caliente$/i;
const ICED = /^iced$|^(con )?hielo$|^frio$/i;

// ── Building it ──────────────────────────────────────────────────────────────

export interface SheetInputs {
  /** The agent's menu as the website shows it (forWebsite), or null without one. */
  menu: AgentMenu | null;
  /** Square, joined to the agent (getPriceBook): sold out, extras' own prices, photos. */
  book: PriceBook;
  /** Names the site never shows (SQUARE_EXCLUDE_RULES); nothing hidden when absent. */
  hidden?: (name: string) => boolean;
}

/** The sheets, in reading order, each with only the blocks that have something in them. */
export function menuSheets({ menu, book, hidden = () => false }: SheetInputs): Sheet[] {
  const source = menu ?? menuFromBoard(book);
  const squareById = new Map(book.items.map((item) => [item.id, item]));
  const squareByKey = new Map(book.items.map((item) => [item.key, item]));
  const known = new Map(DRINKS.map((drink) => [normalizeName(drink.square), drink]));
  const optionPrices = modifierPrices(book);

  const sections = source.sections.filter((section) => !NOT_ON_THE_MENU.test(matchKey(section.name)));
  const allExtras = sections.filter((section) => section.extras).flatMap((section) => section.items);
  // A list named for one item ("Milk / Leche (Americano)") is that item's, not everyone's.
  const extras = allExtras.filter((entry) => !itemOfList(entry.name));
  const ownLists = new Map(
    allExtras.flatMap((entry) => {
      const owner = itemOfList(entry.name);
      return owner ? [[owner, entry] as const] : [];
    }),
  );
  const used = new Set<AgentMenuItem>();

  const square = (item: AgentMenuItem) =>
    (item.square_id ? squareById.get(item.square_id) : undefined) ?? squareByKey.get(itemKey(item.name));
  const drinkFor = (item: AgentMenuItem, priced: PricedItem | undefined) =>
    (priced ? known.get(priced.key) : undefined) ??
    known.get(normalizeName(item.name)) ??
    known.get(normalizeName(plainName(item.name)));

  const toItem = (item: AgentMenuItem, spec: BlockSpec | null): SheetItem => {
    const priced = square(item);
    const drink = drinkFor(item, priced);
    const name = displayName(item.name, drink, spec?.trim);
    const prices = pricesOf(item, drink);
    return {
      id: item.id,
      name,
      description: item.description?.trim() ? bilingual(item.description) : null,
      prices,
      hot: prices.find((price) => !price.label || HOT.test(price.label.en))?.cents ?? null,
      iced: prices.find((price) => price.label && ICED.test(price.label.en))?.cents ?? null,
      photo: item.photo_url?.trim() || priced?.photo || ownPhoto(drink),
      marks: marksFor(item.name, item.allergens),
      soldOut: priced?.soldOut ?? false,
      with: withList(ownLists.get(normalizeName(bilingual(item.name).en)) ?? (priced ? ownLists.get(priced.key) : undefined)),
    };
  };

  const listFor = (entry: AgentMenuItem): OptionGroup => {
    const listName = bilingual(entry.name);
    const titled = LIST_TITLES.find(([pattern]) => pattern.test(matchKey(entry.name)));
    const listCents = cents(entry.price);
    const ownPrices = optionPrices.get(normalizeName(entry.name));
    const named = (entry.description ?? '')
      .split(',')
      .map((option) => option.trim())
      .filter(Boolean)
      .map((option) => {
        const own = ownPrices?.get(normalizeName(option));
        return {
          name: /\)$/.test(option) ? splitOption(option) : bilingual(option),
          cents: own ?? listCents,
          marks: marksFor(bilingual(option).en),
        };
      });
    // A list that names no options ("Extra Shot") is one option: itself.
    const options = named.length ? named : [{ name: listName, cents: listCents, marks: [] }];
    const priced = options.map((option) => option.cents ?? 0);
    const same = priced.every((value) => value === priced[0]);
    return {
      id: entry.id,
      title: titled?.[1] ?? listName,
      note: titled?.[2] ?? null,
      cents: same && priced[0] > 0 ? priced[0] : null,
      options,
    };
  };

  // In the page's order for them (toppings before sauces), whatever the agent's.
  const listRank = (entry: AgentMenuItem) => {
    const rank = LIST_TITLES.findIndex(([pattern]) => pattern.test(matchKey(entry.name)));
    return rank < 0 ? LIST_TITLES.length : rank;
  };
  const extrasMatching = (pattern: RegExp | undefined) =>
    pattern
      ? extras
          .filter((entry) => pattern.test(matchKey(entry.name)))
          .sort((a, b) => listRank(a) - listRank(b))
          .map(listFor)
      : [];

  const regular = sections.filter((section) => !section.extras);
  const visible = (item: AgentMenuItem) => !hidden(item.name) && !NOT_ON_THIS_PAGE.test(matchKey(item.name));

  // Items a block takes by name come out of the section they are kept in.
  const claimed = new Map<BlockSpec, AgentMenuItem[]>();
  for (const spec of BLOCKS) {
    if (!spec.items) continue;
    const pattern = spec.items;
    const taken = regular
      .flatMap((section) => section.items)
      .filter((item) => !used.has(item) && visible(item) && pattern.test(matchKey(item.name)));
    taken.forEach((item) => used.add(item));
    claimed.set(spec, taken);
  }

  const blocks: Array<{ sheet: SheetId; block: SheetBlock }> = [];
  const placed = new Set<AgentMenuSection>();
  for (const spec of BLOCKS) {
    const fromSections = spec.sections
      ? regular.filter((section) => spec.sections!.test(matchKey(section.name)))
      : [];
    fromSections.forEach((section) => placed.add(section));
    const items = [
      ...fromSections.flatMap((section) => section.items).filter((item) => !used.has(item) && visible(item)),
      ...(claimed.get(spec) ?? []),
    ];
    items.forEach((item) => used.add(item));

    // The açaí's toppings and sauces: the agent's lists, else what Square has on the bowl itself.
    const fromAgent = extrasMatching(spec.groups);
    const groups = fromAgent.length > 0 || !spec.groups ? fromAgent : ownGroups(items.map(square), spec.groups);
    if (items.length === 0 && (spec.layout !== 'boxes' || groups.length === 0)) continue;
    blocks.push({
      sheet: spec.sheet,
      block: {
        id: spec.id,
        layout: spec.layout,
        title: spec.title,
        note: spec.note ?? null,
        tone: spec.tone,
        items: offersUnder(byPrice(items.map((item) => toItem(item, spec))), spec.under),
        addOns: [...(spec.choices ? choicesOf(items.map(square), spec.choices.after) : []), ...extrasMatching(spec.addOns)],
        groups,
        ...(spec.canIt ? { canIt: true } : {}),
        ...(spec.hotOnly ? { hotOnly: true } : {}),
        ...(spec.noPhotos ? { noPhotos: true } : {}),
      },
    });
  }

  // A section the page has no place for still shows, under its own name.
  for (const section of regular) {
    if (placed.has(section)) continue;
    const items = section.items.filter((item) => !used.has(item) && visible(item));
    if (!items.length) continue;
    items.forEach((item) => used.add(item));
    const key = matchKey(section.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'more';
    blocks.push({
      sheet: UNKNOWN_SHEET,
      block: {
        id: `section-${key}`,
        layout: 'rows',
        title: bilingual(section.name ?? ''),
        note: null,
        tone: 'matcha',
        items: byPrice(items.map((item) => toItem(item, null))),
        addOns: [],
        groups: [],
      },
    });
  }

  return SHEET_ORDER.flatMap((id) => {
    const onSheet = blocks.filter((entry) => entry.sheet === id).map((entry) => entry.block);
    // A sheet of extras alone (milk, syrups) has nothing to put them on.
    if (!onSheet.some((block) => block.items.length > 0)) return [];
    return [{ id, title: SHEET_TITLES[id], blocks: onSheet }];
  });
}

/**
 * The item's name: the agent's, in both languages when it writes both. The
 * site's own Spanish name for a drink it knows stands in when the agent's is
 * English only and still the site's English name (so a rename in the agent is
 * never shown under the old name).
 */
function displayName(agentName: string, drink: Drink | undefined, trim: RegExp | undefined): Bilingual {
  const named = bilingual(plainName(agentName));
  // "Bacon and Maple" reads as the printed menu's "Bacon & Maple".
  const cut = (value: string) => {
    const short = trim ? value.replace(trim, '').trim() || value : value;
    return short.replace(/\s+and\s+/gi, ' & ');
  };
  const en = cut(named.en);
  if (named.en !== named.es) return { en, es: cut(named.es) };
  const sameAsSite = drink && normalizeName(drink.name.en) === normalizeName(named.en);
  return { en, es: sameAsSite ? cut(drink.name.es) : en };
}

/**
 * Cheapest first, as the owner asked: by each item's lowest price, as the page
 * shows it (the hot price in a hot/iced table). Items at the same price keep
 * the agent's order; one with no price goes last.
 */
function byPrice(items: SheetItem[]): SheetItem[] {
  const lowest = (item: SheetItem) => {
    const known = item.prices.flatMap((entry) => (entry.cents === null ? [] : [entry.cents]));
    return known.length ? Math.min(...known) : Number.POSITIVE_INFINITY;
  };
  return [...items].sort((a, b) => lowest(a) - lowest(b));
}

/** The offers moved to straight after the last item they are for; where they were when there is none. */
function offersUnder(items: SheetItem[], under: BlockSpec['under']): SheetItem[] {
  if (!under) return items;
  const isOffer = (item: SheetItem) => under.offer.test(matchKey(item.name.en));
  const rest = items.filter((item) => !isOffer(item));
  const after = rest.findLastIndex((item) => under.item.test(matchKey(item.name.en)));
  if (after < 0) return items;
  return [...rest.slice(0, after + 1), ...items.filter(isOffer), ...rest.slice(after + 1)];
}

/**
 * What Square makes the customer choose, as a line: "Choose any 2 items:
 * Sausages · Bacon · …". The agent's feed has no such list, only the extras, so this is
 * Square's own, how many included.
 */
function choicesOf(items: Array<PricedItem | undefined>, after: Bilingual): OptionGroup[] {
  const groups = new Map(items.flatMap((item) => item?.groups ?? []).map((group) => [group.id, group]));
  return [...groups.values()]
    .filter((group) => group.minSelected > 0 && group.modifiers.length > 1)
    .map((group) => ({
      id: group.id,
      title: { en: `Choose any ${group.minSelected} items`, es: `Elige ${group.minSelected} ingredientes` },
      note: null,
      cents: null,
      options: group.modifiers.map((modifier) => ({ name: splitOption(modifier.name), cents: modifier.cents || null, marks: [] })),
      after,
      included: true as const,
    }));
}

/** Square's lists on these items that a block draws, titled and priced as the agent's would be. */
function ownGroups(items: Array<PricedItem | undefined>, pattern: RegExp): OptionGroup[] {
  const groups = new Map(items.flatMap((item) => item?.groups ?? []).map((group) => [group.id, group]));
  return [...groups.values()]
    .filter((group) => pattern.test(matchKey(group.name)))
    .map((group) => {
      const prices = new Set(group.modifiers.map((modifier) => modifier.cents));
      return {
        id: group.id,
        title: LIST_TITLES.find(([titled]) => titled.test(matchKey(group.name)))?.[1] ?? bilingual(group.name),
        note: null,
        cents: prices.size === 1 ? group.modifiers[0].cents || null : null,
        options: group.modifiers.map((modifier) => {
          const name = splitOption(modifier.name);
          return { name, cents: modifier.cents, marks: marksFor(name.en) };
        }),
      };
    });
}

/** The item an extras list is kept for, from its name's last brackets: "Milk / Leche (Americano)" → "americano". */
function itemOfList(name: string): string | null {
  const owner = /\(([^()]+)\)\s*$/.exec(name)?.[1]?.trim();
  return owner ? normalizeName(owner) : null;
}

/** An item's own extras list, as its line shows it: "With milk +€0.20". */
function withList(entry: AgentMenuItem | undefined): SheetItem['with'] {
  if (!entry) return null;
  const name = bilingual(entry.name.replace(/\s*\([^()]*\)\s*$/, ''));
  return { name, cents: cents(entry.price) };
}

/** The agent's price and its variants, named in both languages where the site knows the name. */
function pricesOf(item: AgentMenuItem, drink: Drink | undefined): SheetPrice[] {
  const pickName = (label: string): Bilingual => {
    if (drink?.variations.by === 'pick') {
      const pick = drink.variations.picks.find((entry) => normalizeName(entry.square) === normalizeName(label));
      if (pick) return pick.name;
    }
    return bilingual(label);
  };
  const first: SheetPrice = { label: item.price_label ? pickName(item.price_label) : null, cents: cents(item.price) };
  const rest = item.variants.map((variant) => ({ label: pickName(variant.name), cents: cents(variant.price) }));
  return [first, ...rest];
}

/** The site's own photograph of a drink it knows, for an item the agent and Square have none for. */
function ownPhoto(drink: Drink | undefined): string | null {
  if (!drink) return null;
  const art = baseArt(drink);
  return hasArt(art) ? resolveArt(art, null, 'takeaway') : null;
}

/** Square's price for each extra, by list and by name: the agent keeps one price a list. */
function modifierPrices(book: PriceBook): Map<string, Map<string, number>> {
  const lists = new Map<string, Map<string, number>>();
  for (const item of book.items) {
    for (const group of item.groups) {
      if (lists.has(group.key)) continue;
      lists.set(group.key, new Map(group.modifiers.map((modifier) => [modifier.key, modifier.cents])));
    }
  }
  return lists;
}

// ── Without the agent ────────────────────────────────────────────────────────

/** The section names the board's sections are given here, so the specs above place them. */
const BOARD_SECTION: Record<Drink['section'], string> = {
  coffee: 'Classics',
  speciality: 'Speciality',
  smoothies: 'Smoothies',
  cold: 'Cold Drinks',
  tea: 'Tea',
  bakery: 'Bakery',
  food: 'Food',
  bags: 'Coffee Bags',
};

/**
 * The menu as /order shows it when the agent can't be read: the site's own
 * drinks (and whatever Square adds), priced from Square where it can be read,
 * with Square's milk, syrup and extra-shot lists as the extras.
 */
function menuFromBoard(book: PriceBook): AgentMenu {
  const byKey = new Map(book.items.map((item) => [item.key, item]));
  const sections = new Map<string, AgentMenuItem[]>();
  for (const drink of websiteDrinks(book)) {
    const priced = byKey.get(normalizeName(drink.square));
    const variations = priced?.variations ?? [];
    const [first, ...rest] = variations;
    const list = sections.get(BOARD_SECTION[drink.section]) ?? [];
    list.push({
      id: drink.id,
      name: drink.name.en,
      description: null,
      photo_url: priced?.photo ?? null,
      featured: false,
      price: first ? first.cents / 100 : null,
      price_label: first && variations.length > 1 ? first.name : null,
      variants: rest.map((variation) => ({ name: variation.name, price: variation.cents / 100 })),
      square_id: priced?.id ?? null,
    });
    sections.set(BOARD_SECTION[drink.section], list);
  }

  const extras: AgentMenuItem[] = [];
  const seen = new Set<string>();
  for (const group of book.items.flatMap((item) => item.groups)) {
    if (seen.has(group.key) || !/^(milk|syrup|extra shot)$/.test(group.key)) continue;
    seen.add(group.key);
    extras.push({
      id: group.id,
      name: group.name,
      description: group.modifiers.map((modifier) => modifier.name).join(', '),
      photo_url: null,
      featured: false,
      price: group.modifiers.length ? Math.min(...group.modifiers.map((modifier) => modifier.cents)) / 100 : 0,
      price_label: null,
      variants: [],
      square_id: group.id,
    });
  }

  return {
    version: 1,
    business: { id: 0, name: '', currency: book.currency || 'EUR' },
    source: 'square',
    generated_at: book.fetchedAt,
    sections: [
      ...(extras.length ? [{ name: 'Extras', extras: true, items: extras }] : []),
      ...[...sections].map(([name, items]) => ({ name, extras: false, items })),
    ],
  };
}
