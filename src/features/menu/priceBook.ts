/**
 * The price book: what the drinks menu asks Square (and the Business Agent) for.
 *
 * The studio's identity — which drinks exist, what they are called, which
 * options they take — lives in `drinks.ts` and ships with the site. Square
 * keeps what it is actually authoritative about: what a drink costs today,
 * whether it has run out, and what it looks like. The photo rides in the same
 * snapshot as the price, so the two always change together (see ./livePhoto).
 *
 * Everything here is plain data with no server imports, so the client can hold
 * a snapshot and the checkout path can validate against a fresh one.
 */

import { normalizeName } from '@/features/shop/retail';
import type { MenuResponse } from '@/features/order/types';

export interface PricedVariation {
  /** Square catalog object id — what checkout actually sends. */
  id: string;
  /** Square's own variation name, e.g. "Hot", "Iced", "Sit In". */
  name: string;
  /** Normalized form of {@link name}, for matching against the local catalog. */
  key: string;
  cents: number;
  soldOut: boolean;
  /** Square's photo for this variation alone, e.g. the "Iced" shot. */
  photo?: string;
}

export interface PricedModifier {
  id: string;
  name: string;
  key: string;
  cents: number;
  /** Chosen already when the item is opened, as on the till. */
  onByDefault?: true;
}

export interface PricedGroup {
  id: string;
  name: string;
  key: string;
  required: boolean;
  minSelected: number;
  maxSelected: number;
  modifiers: PricedModifier[];
}

/** Where the Business Agent lists an item (see ../agentMenu). */
export interface Listing {
  /** Its place on the agent's menu, across sections. */
  order: number;
  /** The agent's section for it, e.g. "Classics". */
  section: string | null;
  name: string;
  description: string | null;
  featured: boolean;
  /** The agent's photo for it (Square's, as the agent reads it); null when it has none. */
  photo: string | null;
  /** The ways the agent sells it, as it names them ("Strawberry", "Mango"); absent when there is only one. */
  ways?: string[];
}

export interface PricedItem {
  id: string;
  name: string;
  /** Normalized name — the join key between Square and the local catalog. */
  key: string;
  categoryName: string;
  categoryKey: string;
  soldOut: boolean;
  /** Square's photo for the item. */
  photo?: string;
  variations: PricedVariation[];
  groups: PricedGroup[];
  /** Set when the Business Agent lists it; absent when the site is not following the agent. */
  listing?: Listing;
}

export interface PriceBook {
  items: PricedItem[];
  currency: string;
  /** ISO instant the underlying catalog was read from Square. */
  fetchedAt: string;
  /** Café-local date (YYYY-MM-DD) the snapshot belongs to. */
  day: string;
  /**
   * True when Square could not be reached and this is yesterday's prices (or
   * older). The page still renders; it just stops claiming the prices are
   * today's.
   */
  stale: boolean;
  /**
   * The normalized names the Business Agent lists, when the site follows it:
   * the board shows only these (see ../agentMenu). Absent: the board is the
   * site's own, as shipped.
   */
  listed?: string[];
}

/** An empty book renders the menu with prices withheld rather than wrong. */
export const EMPTY_PRICE_BOOK: PriceBook = {
  items: [],
  currency: 'EUR',
  fetchedAt: '1970-01-01T00:00:00.000Z',
  day: '1970-01-01',
  stale: true,
};

/**
 * "Single shot" is the till's word, not the menu's: "Espresso - Single Shot"
 * is the menu's "Espresso".
 */
const SINGLE_SHOT = /\s*(?:[-–—:]\s*|\(\s*)single[ -]shot\s*\)?\s*$|^\s*single[ -]shot\s+/i;

/** An item's name without the till's "single shot", each half of "English / Español" on its own. */
export function plainName(name: string): string {
  return name
    .split(' / ')
    .map((part) => part.replace(SINGLE_SHOT, '').trim() || part.trim())
    .join(' / ');
}

/**
 * The key an item is joined on: its plain name, normalized. So the till's
 * "Espresso - Single Shot" is the site's own Espresso (drinks.ts), with its
 * name, its copy and its takeaway cup, rather than an item the site has
 * nothing for.
 */
export function itemKey(name: string): string {
  return normalizeName(plainName(name));
}

/**
 * Strips the catalog down to prices and identifiers.
 *
 * Item names are the join key, so the whole book is keyed on the normalized
 * name rather than the Square id: ids change when the café rebuilds an item in
 * the POS, names do not. A renamed item falls out of the book and its drink
 * renders price-less, which is loud enough to notice and harmless to a
 * customer — far better than a silently wrong number.
 */
export function toPriceBook(menu: MenuResponse, day: string): PriceBook {
  const items: PricedItem[] = [];

  for (const category of menu.categories) {
    for (const item of category.items) {
      items.push({
        id: item.id,
        name: item.name,
        key: itemKey(item.name),
        categoryName: category.name,
        categoryKey: normalizeName(category.name),
        soldOut: item.soldOut,
        photo: item.imageUrl,
        variations: item.variations.map((v) => ({
          id: v.id,
          name: v.name,
          key: normalizeName(v.name),
          cents: v.priceCents,
          soldOut: item.soldOut,
          photo: v.imageUrl,
        })),
        groups: item.modifierGroups.map((g) => ({
          id: g.id,
          name: g.name,
          key: normalizeName(g.name),
          required: g.required,
          minSelected: g.minSelected,
          maxSelected: g.maxSelected,
          modifiers: g.modifiers.map((m) => ({
            id: m.id,
            name: m.name,
            key: normalizeName(m.name),
            cents: m.priceCents,
            ...(m.onByDefault ? { onByDefault: true as const } : {}),
          })),
        })),
      });
    }
  }

  return {
    items,
    currency: menu.currency,
    fetchedAt: menu.fetchedAt,
    day,
    stale: false,
  };
}

/** Café-local calendar day, which is when "today's prices" turns over. */
export function cafeDay(nowMs: number, timezone: string): string {
  // en-CA gives YYYY-MM-DD, which sorts and compares as a plain string.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(nowMs);
}

/**
 * Index for the lookups the studio does on every render. Built once per
 * snapshot rather than scanning `items` per drink.
 */
export function indexPriceBook(book: PriceBook): Map<string, PricedItem> {
  const byKey = new Map<string, PricedItem>();
  for (const item of book.items) {
    // First write wins: Square carries a handful of duplicate names across
    // categories (the POS has two "Food" categories), and the earlier entry is
    // the one the catalog normalizer already ordered first.
    if (!byKey.has(item.key)) byKey.set(item.key, item);
  }
  return byKey;
}

/** Finds a variation by Square's name, e.g. "Hot"; undefined if the item lacks it. */
export function findVariation(
  item: PricedItem | undefined,
  variationName: string,
): PricedVariation | undefined {
  if (!item) return undefined;
  const needle = normalizeName(variationName);
  return item.variations.find((v) => v.key === needle);
}

/** Finds a modifier group by Square's list name, e.g. "Milk". */
export function findGroup(item: PricedItem | undefined, groupName: string): PricedGroup | undefined {
  if (!item) return undefined;
  const needle = normalizeName(groupName);
  return item.groups.find((g) => g.key === needle);
}

/** Cheapest variation in cents, or undefined when the item carries no price. */
export function lowestCents(item: PricedItem | undefined): number | undefined {
  if (!item || item.variations.length === 0) return undefined;
  return Math.min(...item.variations.map((v) => v.cents));
}
