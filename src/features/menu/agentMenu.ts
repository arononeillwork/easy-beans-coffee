/**
 * What the Business Agent decides about the menu here.
 *
 * The café keeps its menu once, in the Business Agent (its back office), and
 * the agent sends it everywhere: Google Maps, the screens, the printed menus —
 * and this site. So the agent is what says which items are on the menu:
 *
 * - An item taken off the menu in the agent leaves the board, the home page
 *   and the in-café board, the same minute it leaves Google Maps.
 * - An item the agent lists that this site has no copy or photography for
 *   still appears, in the section its category maps to, with the agent's
 *   name and description and the "photo soon" plate, and can be ordered.
 * - Items the site does know keep their bilingual copy and option rails
 *   (`drinks.ts`).
 * - The photos are the agent's (Square's), carried with the price: change an
 *   item's photo in Square and the site shows it when it next shows the price.
 *   See ./livePhoto.
 *
 * - The prices shown are the agent's: change a price on its Menu page and the
 *   site, the screens and Google Maps all show it within minutes. Where the
 *   agent has no price for something (not priced yet, or an extra like oat
 *   milk, which the agent leaves to Square), Square's is shown.
 *
 * Square still takes the money, so ordering still needs Square's ids: the
 * agent's items are joined to the Square catalog by Square item id (the agent
 * reads its menu from Square) and then by name, and checkout charges Square's
 * price. For Easy Beans the two are the same: the agent reads its menu from
 * Square, and a price changed in the agent is changed in Square within a
 * minute. Any moment they differ, the server logs it.
 *
 * Without the agent (not configured, or never reached) nothing here applies
 * and the board is `drinks.ts`, as before.
 *
 * Plain data, no server imports: the studio runs this in the browser too.
 */

import { normalizeName } from '@/features/shop/retail';
import { bilingual, bilingualDescription } from './bilingual';
import { DRINKS, KNOWN_OPTIONS, SECTIONS } from './drinks';
import { indexPriceBook, itemKey, lowestCents, type Listing, type PriceBook, type PricedGroup, type PricedItem } from './priceBook';
import type { Bilingual, Drink, Family, Mix, OptionRef, Section, Serve, VariationMap } from './types';

// ── The feed (business-agent: shared/websiteFeed.ts, version 1) ──────────────

export interface AgentMenuItem {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  featured: boolean;
  /** Tax included; null when not priced yet. */
  price: number | null;
  /** What `price` is for when the item is sold more than one way, e.g. "Hot". */
  price_label: string | null;
  /** The other ways it is sold, each at its whole price. */
  variants: Array<{ name: string; price: number | null }>;
  square_id: string | null;
  /**
   * Whether the owner put it on their website (the agent's Menu →
   * Website). False keeps it on the screens and printed menus but off the site;
   * absent (an agent from before the choice existed) counts as true.
   */
  on_website?: boolean;
  /**
   * The allergens the agent keeps for the item, as it names them ("gluten",
   * "milk"…); absent while it has none for it. Read by the menu page
   * (./sheet/marks), which shows the café's own list for an item until then.
   */
  allergens?: string[] | null;
}

/** The owner's website settings, as the agent sends them with the menu. */
export interface AgentWebsiteSettings {
  /** How long customers' devices keep menu photos, in seconds; null: the site's default. */
  photo_cache_seconds: number | null;
}

export interface AgentMenuSection {
  name: string | null;
  /** Square's modifier lists (Milk, Syrup…): options on items, not items. */
  extras: boolean;
  items: AgentMenuItem[];
}

export interface AgentMenu {
  version: 1;
  business: { id: number; name: string; currency: string };
  source: 'custom' | 'square';
  generated_at: string;
  sections: AgentMenuSection[];
  /** Absent from an agent that doesn't send it yet. */
  website?: AgentWebsiteSettings;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : null);
const amount = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/**
 * The agent's section of Square's lists (milk, syrups, toppings). It has sent
 * it with `extras: false` since December 2026, so it goes by its name too.
 */
const isExtrasSection = (name: unknown) => typeof name === 'string' && /^extras?$/i.test(name.split(' / ')[0].trim());

/**
 * The feed, checked: version 1, with every item named. Anything else is null,
 * and the site keeps the menu it already had rather than an empty one.
 */
export function parseAgentMenu(raw: unknown): AgentMenu | null {
  if (!isObject(raw) || raw.version !== 1 || !Array.isArray(raw.sections) || !isObject(raw.business)) return null;
  const sections: AgentMenuSection[] = [];
  for (const section of raw.sections) {
    if (!isObject(section) || !Array.isArray(section.items)) return null;
    const items: AgentMenuItem[] = [];
    for (const item of section.items) {
      if (!isObject(item) || !text(item.name)?.trim()) return null;
      items.push({
        id: text(item.id) ?? text(item.name)!,
        name: text(item.name)!.trim(),
        description: text(item.description),
        photo_url: text(item.photo_url),
        featured: item.featured === true,
        price: amount(item.price),
        price_label: text(item.price_label),
        variants: Array.isArray(item.variants)
          ? item.variants.filter(isObject).flatMap((v) => (text(v.name) ? [{ name: text(v.name)!, price: amount(v.price) }] : []))
          : [],
        square_id: text(item.square_id),
        ...(typeof item.on_website === 'boolean' ? { on_website: item.on_website } : {}),
        ...withAllergens(allergenNames(item.allergens)),
      });
    }
    sections.push({ name: text(section.name), extras: section.extras === true || isExtrasSection(section.name), items });
  }
  return {
    version: 1,
    business: {
      id: amount(raw.business.id) ?? 0,
      name: text(raw.business.name) ?? '',
      currency: text(raw.business.currency) ?? 'EUR',
    },
    source: raw.source === 'square' ? 'square' : 'custom',
    generated_at: text(raw.generated_at) ?? new Date(0).toISOString(),
    sections,
    ...(isObject(raw.website) ? { website: { photo_cache_seconds: photoCacheSeconds(raw.website.photo_cache_seconds) } } : {}),
  };
}

/**
 * The agent's allergens for an item: a list of names, or one string of them
 * separated by commas. Null when it sends none (the field is null until the
 * agent has allergens for the item).
 */
function allergenNames(value: unknown): string[] | null {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,;]/) : null;
  if (!list) return null;
  const names = list
    .map((entry) => (typeof entry === 'string' ? entry : isObject(entry) ? (text(entry.name) ?? text(entry.id)) : null))
    .flatMap((entry) => (entry?.trim() ? [entry.trim()] : []));
  return names.length ? names : null;
}

const withAllergens = (allergens: string[] | null) => (allergens ? { allergens } : {});

function photoCacheSeconds(value: unknown): number | null {
  const seconds = amount(value);
  return seconds !== null && seconds >= 0 ? Math.min(Math.round(seconds), MAX_PHOTO_CACHE_SECONDS) : null;
}

/** A year: the longest a device is ever told to keep a photo, whatever the feed says. */
export const MAX_PHOTO_CACHE_SECONDS = 365 * 24 * 60 * 60;

/**
 * The agent's menu as the website shows it: without the items the owner left
 * off their website in the agent. The owner chooses there (Menu →
 * Website), and an item new in Square stays off until they tick it — that rule
 * is the agent's. The in-café screens follow the whole menu, not this.
 */
export function forWebsite(menu: AgentMenu | null): AgentMenu | null {
  if (!menu) return null;
  const hasDouble = menu.sections.some((section) => !section.extras && section.items.some((item) => isDouble(item.name)));
  const named = (item: AgentMenuItem): AgentMenuItem => {
    if (isDouble(item.name)) return { ...item, name: ESPRESSO };
    if (isBarrys(item.name)) return { ...item, name: IRISH_TEA };
    if (itemKey(item.name) === 'breakfast') return { ...item, name: BREAKFAST.name, description: item.description?.trim() || BREAKFAST.description };
    return item;
  };
  return {
    ...menu,
    sections: menu.sections.map((section) =>
      section.extras
        ? section
        : {
            ...section,
            items: section.items
              .filter((item) => item.on_website !== false && !(hasDouble && isSingle(item.name)))
              .map(named),
          },
    ),
  };
}

/** The till's "BREAKFAST", as the printed menu words it. A description written in the agent wins. */
const BREAKFAST = {
  name: 'Build your own Irish breakfast / Monta tu desayuno irlandés',
  description: 'Choose your favourite breakfast items and build it your way (toast included). / Elige lo que más te guste y móntalo a tu manera (tostada incluida).',
};

/**
 * The website sells one espresso, and it is the till's Double Espresso at its
 * price, called just "Espresso" (the owner's choice). The till's single shot
 * stays at the counter, off /menu and /order. The in-café screens are not the
 * website: they keep both, under the till's names.
 */
const ESPRESSO = 'Espresso';
const ESPRESSO_KEY = itemKey(ESPRESSO);
const DOUBLES = new Set(['double espresso', 'espresso doble']);
const isDouble = (name: string) => name.split(' / ').some((half) => DOUBLES.has(itemKey(half)));
const isSingle = (name: string) => itemKey(name) === ESPRESSO_KEY;

/**
 * The till's "Barry's Tea" says what it is on the website, brand in brackets
 * (the owner's choice). Square, the agent and the in-café screens keep the
 * till's name.
 */
const IRISH_TEA = "Irish Tea (Barry's) / Té irlandés (Barry's)";
const isBarrys = (name: string) => name.split(' / ').some((half) => /^barry['’]?s( tea)?$/.test(itemKey(half)));

/** Square's items as the website sells them: the double as "Espresso", so an order for one is charged as the double; Barry's as Irish Tea. */
export function forWebsiteBook(book: PriceBook): PriceBook {
  const hasDouble = book.items.some((item) => isDouble(item.name));
  if (!hasDouble && !book.items.some((item) => isBarrys(item.name))) return book;
  return {
    ...book,
    items: book.items
      .filter((item) => !(hasDouble && isSingle(item.name)))
      .map((item) => {
        if (isDouble(item.name)) return { ...item, name: ESPRESSO, key: ESPRESSO_KEY };
        if (isBarrys(item.name)) return { ...item, name: IRISH_TEA, key: itemKey(IRISH_TEA) };
        return item;
      }),
  };
}

// ── Following it ─────────────────────────────────────────────────────────────

const cents = (price: number) => Math.round(price * 100);

/**
 * The agent's price for each of the item's Square variations, in cents, by
 * variation id — read the way the agent itself writes prices to Square
 * (business-agent: shared/menuSquare.ts, squarePriceChanges): its price is for
 * the variation its price label names ("Hot"), else the first; its variants
 * name the others ("Iced"), each at its whole price; any variation it doesn't
 * name keeps the difference it has in Square from that one, so sit in and
 * takeaway at one price stay at one price. Nothing when the agent has no price.
 */
function agentCents(entry: AgentMenuItem, item: PricedItem): Map<string, number> {
  const out = new Map<string, number>();
  if (entry.price === null || entry.price < 0 || item.variations.length === 0) return out;
  const named = new Map<string, number | null>();
  for (const variant of entry.variants) named.set(normalizeName(variant.name), variant.price);
  const label = entry.price_label ? normalizeName(entry.price_label) : null;
  const anchor = (label && item.variations.find((v) => v.key === label)) || item.variations[0];
  const base = cents(entry.price);
  for (const variation of item.variations) {
    if (variation === anchor) out.set(variation.id, base);
    else if (named.has(variation.key)) {
      const price = named.get(variation.key);
      if (price !== null && price !== undefined && price >= 0) out.set(variation.id, cents(price));
    } else out.set(variation.id, Math.max(0, base + variation.cents - anchor.cents));
  }
  return out;
}

/** Where the agent's price and Square's differ, as lines for the server log. */
function disagreementsFor(item: PricedItem, prices: Map<string, number>): string[] {
  return item.variations.flatMap((variation) => {
    const agent = prices.get(variation.id);
    if (agent === undefined || agent === variation.cents) return [];
    return [`${item.name} (${variation.name}): agent ${(agent / 100).toFixed(2)}, Square ${(variation.cents / 100).toFixed(2)}`];
  });
}

/**
 * The price book, cut to what the agent lists and priced at the agent's
 * prices: Square items the agent does not list are dropped (so their drinks
 * leave the board), the rest carry where they sit on the agent's menu and the
 * agent's price for each way they're sold. `listed` keeps the listed names even
 * when Square could not be read, so the board still follows the agent without
 * prices.
 */
export function applyAgentMenu(
  book: PriceBook,
  menu: AgentMenu | null,
): { book: PriceBook; disagreements: string[] } {
  if (!menu) return { book, disagreements: [] };
  const entries = menu.sections
    .filter((section) => !section.extras)
    .flatMap((section) => section.items.map((item) => ({ item, section: section.name })));

  const byId = new Map(book.items.map((item) => [item.id, item]));
  const byKey = indexPriceBook(book);
  const claimed = new Map<string, Listing>();
  const prices = new Map<string, Map<string, number>>();
  const listed = new Set<string>();
  const disagreements: string[] = [];

  entries.forEach(({ item: entry, section }, order) => {
    listed.add(itemKey(entry.name));
    const item = (entry.square_id ? byId.get(entry.square_id) : undefined) ?? byKey.get(itemKey(entry.name));
    if (!item || claimed.has(item.id)) return;
    listed.add(item.key);
    claimed.set(item.id, {
      order,
      section,
      name: entry.name,
      description: entry.description?.trim() || null,
      featured: entry.featured,
      photo: entry.photo_url?.trim() || null,
      ...(entry.variants.length
        ? { ways: [entry.price_label, ...entry.variants.map((variant) => variant.name)].filter((way): way is string => Boolean(way)) }
        : {}),
    });
    const agent = agentCents(entry, item);
    prices.set(item.id, agent);
    disagreements.push(...disagreementsFor(item, agent));
  });

  return {
    book: {
      ...book,
      items: book.items.flatMap((item) => {
        const listing = claimed.get(item.id);
        if (!listing) return [];
        const agent = prices.get(item.id);
        const variations = item.variations.map((variation) => {
          const price = agent?.get(variation.id);
          return price === undefined ? variation : { ...variation, cents: price };
        });
        return [{ ...item, variations, listing }];
      }),
      listed: [...listed],
    },
    disagreements,
  };
}

// ── The board ────────────────────────────────────────────────────────────────

/** The agent's section names, as this site's sections. Anything else is food. */
const SECTION_OF: Array<[RegExp, Section]> = [
  [/^(classics?|clasicos?|coffees?|cafes?|hot drinks?|bebidas calientes)$/, 'coffee'],
  [/^(speciality|specialty|specials?|especialidad(es)?)$/, 'speciality'],
  [/^(teas?|tes?|infusion(s|es)?)$/, 'tea'],
  [/^(smoothies?|batidos?|juices?|zumos?)$/, 'smoothies'],
  [/^(cold drinks?|soft drinks?|drinks|bebidas( frias)?|refrescos|the fridge|la nevera|alcohol|beers?|cervezas?|wines?|water)$/, 'cold'],
  [/^(bakery|panaderia|pastr(y|ies)|cakes?|sweet things|bolleria|pasteleria|tartas?|dulces)$/, 'bakery'],
  [/^((coffee )?bags?|(coffee )?beans|retail|cafe en (bolsa|grano)|bolsas?( de cafe)?)$/, 'bags'],
];

/**
 * The agent names its sections in both languages, "English / Español"
 * ("Smoothies / Batidos"), so each half is read on its own: the whole name
 * matches none of the patterns, and every item the site has no copy for
 * would land under food.
 */
function sectionFor(name: string | null): Section {
  for (const key of sectionHalves(name)) {
    const found = SECTION_OF.find(([pattern]) => pattern.test(key));
    if (found) return found[1];
  }
  return 'food';
}

const sectionHalves = (name: string | null) => normalizeName(name ?? '').split('/').map((half) => half.trim());

/** "Acai Bowl / Bowl de Açaí" as its two languages; any other name is the same in both, or has its Spanish from the site. */
function bilingualName(value: string): Bilingual {
  const parts = value.split(' / ').map((part) => part.trim());
  if (parts.length === 2 && parts[0] && parts[1]) return { en: parts[0], es: parts[1] };
  return bilingual(value.trim());
}

const FAMILY: Record<Section, Family> = {
  coffee: 'coffee',
  speciality: 'chai',
  tea: 'leaf',
  smoothies: 'fruit',
  cold: 'bottle',
  bakery: 'coffee',
  food: 'fruit',
  bags: 'coffee',
};

const SERVES: Record<Section, Serve[]> = {
  coffee: ['takeaway'],
  speciality: ['takeaway'],
  tea: ['takeaway'],
  smoothies: ['takeaway'],
  cold: ['takeaway'],
  bakery: ['takeaway'],
  food: ['takeaway'],
  bags: ['takeaway'],
};

const same = (value: string): Bilingual => ({ en: value, es: value });
const HOT = /^hot$/i;
const ICED = /^iced$/i;
const SIT_IN = /^(sit[ -]?in|eat[ -]?in|para aqui)$/i;
const TAKEAWAY = /^(take[ -]?away|to go|para llevar)$/i;

/** A pack size in grams (or millilitres), to compare two of them; null for any other name. */
function packSize(name: string): number | null {
  const value = name.trim();
  if (!SIZE.test(value)) return null;
  const unit = value.replace(/[\d.,\s]/g, '').toLowerCase();
  const scale = unit === 'kg' || unit === 'l' ? 1000 : unit === 'cl' ? 10 : 1;
  return parseFloat(value.replace(',', '.')) * scale;
}

/**
 * Coffee bag sizes, smallest first whatever order Square keeps them in. The
 * first is the one the board opens on, so every bag opens on its 200g photo
 * and price, not on the 1kg.
 */
function smallestFirst(names: string[]): string[] {
  return [...names].sort((a, b) => (packSize(a) ?? Infinity) - (packSize(b) ?? Infinity));
}

/** What the item's Square variations mean, read off their names. */
function variationsOf(item: PricedItem, section: Section): VariationMap {
  const inSquare = item.variations.map((variation) => variation.name);
  const names = section === 'bags' ? smallestFirst(inSquare) : inSquare;
  const hot = names.find((name) => HOT.test(name));
  const iced = names.find((name) => ICED.test(name));
  if ((hot || iced) && names.every((name) => HOT.test(name) || ICED.test(name))) return { by: 'temp', hot, iced };
  const sitIn = names.find((name) => SIT_IN.test(name));
  const takeaway = names.find((name) => TAKEAWAY.test(name));
  if (sitIn && takeaway && names.length === 2) return { by: 'serve', sitIn, takeaway };
  if (names.length <= 1) return { by: 'none', name: names[0] ?? '' };
  return {
    by: 'pick',
    label: { en: 'Pick one', es: 'Elige uno' },
    picks: names.map((name, index) => ({ id: `${index}-${slug(name)}`, square: name, name: bilingual(name) })),
  };
}

function slug(value: string): string {
  return normalizeName(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}

const KNOWN = new Map(KNOWN_OPTIONS.map((ref) => [normalizeName(ref.square), ref]));

/** A Square variation name that is a pack size: "250g", "1 kg", "330ml". */
const SIZE = /^\d+(?:[.,]\d+)?\s?(?:g|kg|ml|cl|l)$/i;

/**
 * The description, led by the pack size when the item comes in one size only.
 * With two sizes (a 1kg and a 250g bag) the pick list says it; with one there
 * is no list, so "250g" in Square would otherwise show nowhere.
 */
function withSize(description: Bilingual, variations: VariationMap, section: Section): Bilingual {
  const size = variations.by === 'none' && SIZE.test(variations.name.trim()) ? variations.name.trim() : null;
  if (!size) return description;
  const join = (lead: string, text: string) => (text ? `${lead} ${text}` : lead);
  if (section !== 'bags') return { en: join(`${size}.`, description.en), es: join(`${size}.`, description.es) };
  return { en: join(`${size} bag.`, description.en), es: join(`Bolsa de ${size}.`, description.es) };
}

/**
 * A list the site has no label for: Square's name, unless the customer has to
 * choose a set number from it. The till's "BREAKFAST ONLY 2" says that to
 * staff; this says it to a customer, as the printed menu does.
 */
function optionRefFor(group: PricedGroup): OptionRef {
  const n = group.minSelected;
  if (n < 2 || n !== group.maxSelected) return { square: group.name, label: bilingual(group.name) };
  return {
    square: group.name,
    label: { en: `Choose any ${n} items`, es: `Elige ${n} ingredientes` },
    hint: { en: 'Each selection counts as one item', es: 'Cada elección cuenta como uno' },
  };
}

/** An item the site has no copy for, dressed from the agent and Square. */
function drinkFromAgent(item: PricedItem & { listing: Listing }, id: string): Drink {
  const section = sectionFor(item.listing.section);
  const variations = variationsOf(item, section);
  const blurb = SECTIONS.find((entry) => entry.id === section)?.blurb;
  const options: OptionRef[] = item.groups.map((group) => KNOWN.get(group.key) ?? optionRefFor(group));
  return {
    id,
    square: item.name,
    section,
    family: FAMILY[section],
    name: bilingualName(item.listing.name),
    tagline: blurb ?? same(''),
    description: withSize(bilingualDescription(item.listing.description ?? '', item.listing.name), variations, section),
    variations,
    serves: SERVES[section],
    options,
    madeToOrder: section !== 'bakery' && section !== 'cold' && section !== 'bags',
  };
}

/**
 * Every entry on the board, in board order: the site's own drinks the agent
 * lists (all of them when the site is not following the agent), then the
 * agent's other items in the agent's order. The studio, the home page board
 * and the in-café board all read this rather than `DRINKS`.
 */
export function boardDrinks(book: PriceBook): Drink[] {
  if (!book.listed) return DRINKS;
  const listed = new Set(book.listed);
  const curated = DRINKS.filter((drink) => listed.has(normalizeName(drink.square)));
  const known = new Set(curated.map((drink) => normalizeName(drink.square)));
  const ids = new Set(DRINKS.map((drink) => drink.id));

  const extra = book.items
    .filter((item): item is PricedItem & { listing: Listing } =>
      Boolean(item.listing) && !known.has(item.key) && item.variations.length > 0,
    )
    .sort((a, b) => a.listing.order - b.listing.order)
    .map((item) => {
      let id = `menu-${slug(item.listing.name)}`;
      for (let n = 2; ids.has(id); n += 1) id = `menu-${slug(item.listing.name)}-${n}`;
      ids.add(id);
      return drinkFromAgent(item, id);
    });

  return [...curated, ...extra];
}

/** The board as the website shows it (/order, /menu): one espresso, not the screens' two. */
export function websiteDrinks(book: PriceBook): Drink[] {
  const mix = chiaMix(book);
  return boardDrinks(book)
    .filter((drink) => !isDouble(drink.square))
    .map((drink) => (mix && CHIA_DEAL.test(normalizeName(drink.square)) ? { ...drink, mix } : drink));
}

const CHIA_DEAL = /^chia (deal|offer)\b/;

/**
 * What the chia deal is filled with: the chia puddings the agent sells one by
 * one, by the names it has for them, so a flavour added or dropped there is
 * added or dropped here. How many is the deal's own description ("Any 3 chia
 * puddings for €15"). Null while the agent lists no deal, or no chia to fill it.
 */
function chiaMix(book: PriceBook): Mix | null {
  const deal = book.items.find((item) => CHIA_DEAL.test(item.key));
  const chia = book.items.find((item) => /^chia\b/.test(item.key) && !CHIA_DEAL.test(item.key));
  if (!deal || !chia) return null;
  const ways = chia.listing?.ways ?? chia.variations.map((variation) => variation.name);
  if (ways.length < 2) return null;
  const count = Number(/\b(?:any|choose|pick)\s+(\d+)\b/i.exec(deal.listing?.description ?? '')?.[1]) || 3;
  return {
    label: { en: `Choose any ${count}`, es: `Elige ${count}` },
    count,
    types: ways.map((way) => ({ id: normalizeName(way), name: bilingual(way) })),
  };
}

/**
 * Cheapest first, as /menu lists each of its parts (./sheet/menuSheet, byPrice):
 * by an item's lowest price, the one its tile shows. Items at the same price
 * keep the agent's order, and one with no price goes last. Used by /order.
 */
export function cheapestFirst(drinks: Drink[], prices: Map<string, PricedItem>): Drink[] {
  const last = Number.POSITIVE_INFINITY;
  const rank = (drink: Drink) => {
    const item = prices.get(normalizeName(drink.square));
    // Square's missing price reads as 0, which is no price rather than a free item.
    return { cents: lowestCents(item) || last, order: item?.listing?.order ?? last };
  };
  const compare = (a: number, b: number) => (a === b ? 0 : a - b);
  return drinks
    .map((drink) => ({ drink, ...rank(drink) }))
    .sort((a, b) => compare(a.cents, b.cents) || compare(a.order, b.order))
    .map((entry) => entry.drink);
}

// ── The order /order reads in ────────────────────────────────────────────────

const ALCOHOL_SECTION = /^(alcohol|beers?|cervezas?|wines?|vinos?)$/;
/** The beers this site has its own entry for, when the agent can't say which section they are in. */
const ALCOHOL_NAME = /^(corona|estrella)\b/;

/** The owner's order for the food: each part in turn, anything else after them. */
const FOOD_ORDER: Array<(name: string, section: string[]) => boolean> = [
  (name) => /\bacai\b/.test(name),
  (name) => /\bbreakfast\b/.test(name) && !/\bdeal\b/.test(name),
  (name) => /^tostadas?\b/.test(name),
  (name, section) => /\bsambo\b/.test(name) || section.some((half) => /^(sambos?|toasties?)$/.test(half)),
  (_name, section) => section.some((half) => /(pancake|crepe|tortita)/.test(half)),
  (name) => /^chia\b/.test(name),
];

/**
 * A section of /order in the owner's order: fresh orange juice first and the
 * alcohol last among the cold drinks, the food part by part ({@link FOOD_ORDER}),
 * and cheapest first inside each part and everywhere else.
 */
export function inOrderPageOrder(drinks: Drink[], prices: Map<string, PricedItem>): Drink[] {
  const rank = (drink: Drink): number => {
    const name = normalizeName(drink.square);
    const section = sectionHalves(prices.get(name)?.listing?.section ?? null);
    if (drink.section === 'cold') {
      if (/^fresh orange juice\b/.test(name)) return 0;
      return ALCOHOL_NAME.test(name) || section.some((half) => ALCOHOL_SECTION.test(half)) ? 2 : 1;
    }
    if (drink.section === 'food') {
      const place = FOOD_ORDER.findIndex((matches) => matches(name, section));
      return place < 0 ? FOOD_ORDER.length : place;
    }
    return 0;
  };
  // Array.sort is stable, so the price order holds inside each part.
  return cheapestFirst(drinks, prices).sort((a, b) => rank(a) - rank(b));
}
