/**
 * The little lettered dots on the menu page: the five allergens on the café's
 * counter sign (G gluten, D dairy, E egg, N nuts, S soy) and V for vegan.
 *
 * Whose list: the Business Agent's. Its menu feed carries `allergens` on every
 * item, and once the agent has them for an item (its Allergens page) the page
 * shows exactly those. Until then the page shows the café's own list below,
 * copied from the printed menu (Easy Beans Menu, Draft 42), so nothing that
 * menu marks goes unmarked here.
 *
 * Plain data, no server imports.
 */

import { normalizeName } from '@/features/shop/retail';

export const MARKS = ['gluten', 'milk', 'egg', 'nuts', 'soy', 'vegan'] as const;

export type Mark = (typeof MARKS)[number];

/** What each dot says, in the order the key reads. */
export const MARK_LETTER: Record<Mark, { en: string; es: string }> = {
  gluten: { en: 'G', es: 'G' },
  milk: { en: 'D', es: 'L' },
  egg: { en: 'E', es: 'H' },
  nuts: { en: 'N', es: 'F' },
  soy: { en: 'S', es: 'S' },
  vegan: { en: 'V', es: 'V' },
};

export const MARK_LABEL: Record<Mark, { en: string; es: string }> = {
  gluten: { en: 'Gluten', es: 'Gluten' },
  milk: { en: 'Dairy', es: 'Lácteos' },
  egg: { en: 'Egg', es: 'Huevo' },
  nuts: { en: 'Nuts', es: 'Frutos secos' },
  soy: { en: 'Soy', es: 'Soja' },
  vegan: { en: 'Vegan', es: 'Vegano' },
};

/** The agent's (or anyone's) names for each, English and Spanish, as they come. */
const SYNONYMS: Array<[RegExp, Mark]> = [
  [/^(gluten|cereals?( containing gluten)?|wheat|cereales( con gluten)?|trigo|g)$/, 'gluten'],
  [/^(milk|dairy|lactose|leche|lacteos?|lactosa|d|l)$/, 'milk'],
  [/^(eggs?|huevos?|e|h)$/, 'egg'],
  [/^((tree )?nuts?|peanuts?|frutos (secos|de cascara)|cacahuetes?|almonds?|n)$/, 'nuts'],
  [/^(soy|soya|soybeans?|soja|s)$/, 'soy'],
  [/^(vegan|vegano|vegana|plant[ -]based|v)$/, 'vegan'],
];

/** The agent's allergen names as dots, in the key's order; names it can't place are left out. */
export function marksFromNames(names: readonly string[]): Mark[] {
  const found = new Set<Mark>();
  for (const name of names) {
    const key = normalizeName(name).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const hit = SYNONYMS.find(([pattern]) => pattern.test(key));
    if (hit) found.add(hit[1]);
  }
  return MARKS.filter((mark) => found.has(mark));
}

/** An item's name as the list below is keyed: no accents, "&" and "and" alike, no "Tostada –". */
export function markKey(name: string): string {
  return normalizeName(name)
    .replace(/&/g, ' and ')
    .replace(/^tostadas?\s*[–-]\s*/, '')
    .replace(/\s+sambo$/, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const G: Mark = 'gluten';
const D: Mark = 'milk';
const E: Mark = 'egg';
const N: Mark = 'nuts';
const S: Mark = 'soy';
const V: Mark = 'vegan';

/**
 * The printed menu's marks (Draft 42), by the item's name in the agent. Only
 * what that menu marks; an item it doesn't list has no dots until the agent
 * has its allergens.
 */
const PRINTED: Record<string, Mark[]> = {
  // Fresh bakes
  croissant: [G, D, E],
  'classic croissant': [G, D, E],
  'chocolate croissant': [G, D, E, S],
  'almond croissant': [G, D, E, N],
  'pain au chocolat': [G, D, E, S],
  'ham and cheese croissant': [G, D, E],
  // The Blend Bar
  'strawberry sunrise': [D],
  tropical: [D],
  'gym nut': [G, N, V],
  'berry blast': [V],
  'tropical touch': [V],
  'green machine': [V],
  // Boosts and chia pudding
  'vanilla protein': [D],
  'chia fruit parfait': [D],
  'chia pudding': [D],
  'chia deal': [D],
  // Breakfast
  'small irish breakfast': [G, D, E],
  'large irish breakfast': [G, D, E],
  // Crêpes and pancakes
  'fresh fruit and sweet drizzle': [G, D, E],
  'bacon and maple': [G, D, E],
  'banana and chocolate': [G, D, E, N, S],
  'biscoff crunch': [G, D, E, S],
  'strawberry and cream': [G, D, E],
  // The açaí bowl's granola
  'gluten free granola': [V],
  // Tostadas
  'spanish classic': [G, V],
  'classic with jamon': [G],
  'avocado fresh': [G, V],
  'avocado and eggs': [G, E],
  'spanish special': [G, E],
  'eggs and toast': [G, E],
  'breakfast deal tostada cafe con leche': [G, D],
  // Toasties
  'ham and cheese': [G, D],
  bacon: [G, D],
  'bacon and egg': [G, D, E],
};

/**
 * The dots for an item: the agent's when it has allergens for it, else the
 * printed menu's, else none.
 */
export function marksFor(name: string, agentNames?: readonly string[] | null): Mark[] {
  if (agentNames?.length) {
    const marks = marksFromNames(agentNames);
    if (marks.length) return marks;
  }
  return PRINTED[markKey(name)] ?? [];
}
