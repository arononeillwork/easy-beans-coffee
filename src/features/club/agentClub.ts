/**
 * The café's coffee club as the Business Agent sells it: what it costs a month
 * (Square charges it) and what it gives each week, or each day (the agent counts them). The
 * site reads it for the public club page and the header's "Join the club".
 *
 * The feed's contract lives in the business-agent repo, docs/WEBSITE.md → "The
 * coffee club". This module is the plain-data half, parsed and unit-tested
 * without a network call; the fetch is server/businessAgent/clubFeed.
 */

/** When the free coffee can be had: from and to ("09:00", the café's time) on these days (Monday 1 … Sunday 7). */
export interface ClubHours {
  from: string;
  to: string;
  days: number[];
}

export interface ClubOffer {
  name: string;
  /** A month, in `currency`. */
  price: number;
  currency: string;
  coffees_per_week: number;
  /** As many coffees as they like at `hours`, one per order, rather than `coffees_per_week`. */
  unlimited: boolean;
  /** One coffee a day rather than so many a week (`coffees_per_week` is 7 then); never with `unlimited`. */
  daily: boolean;
  /** The free coffee only at these times; null: whenever the café is open. */
  hours: ClubHours | null;
  /** The most a free coffee is worth (a dearer drink costs the difference); null when not said. */
  max_value: number | null;
  /** False: the club is shown, with no way to join. */
  taking_members: boolean;
}

/** The agent's feed (version 1), as far as the site reads it. */
export interface AgentClub {
  version: 1;
  business: { id: number; name: string };
  club: ClubOffer;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const amount = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The free coffee's times as the agent sends them, checked; anything else is null (shown without times). */
export function parseClubHours(v: unknown): ClubHours | null {
  if (!isObject(v) || typeof v.from !== 'string' || typeof v.to !== 'string' || !HHMM.test(v.from) || !HHMM.test(v.to) || v.from >= v.to) return null;
  const days = Array.isArray(v.days) ? [...new Set(v.days)].filter((d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 7).sort() : [];
  return days.length ? { from: v.from, to: v.to, days } : null;
}

const DAY_NAMES = { en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], es: ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'] } as const;
const clock = (hhmm: string) => hhmm.replace(/^0(\d)/, '$1');

/** "9:00–11:00", with the days when they aren't every day: "9:00–11:00, Mon–Fri" ("lun–vie" in Spanish), as the agent says them. */
export function clubHoursText(h: ClubHours, lang: 'en' | 'es'): string {
  const names = DAY_NAMES[lang];
  let dayText = '';
  if (h.days.length < 7) {
    const runs: number[][] = [];
    for (const d of h.days) {
      const last = runs[runs.length - 1];
      if (last && last[last.length - 1] === d - 1) last.push(d);
      else runs.push([d]);
    }
    dayText = `, ${runs.map((r) => (r.length > 2 ? `${names[r[0] - 1]}–${names[r[r.length - 1] - 1]}` : r.map((d) => names[d - 1]).join(', '))).join(', ')}`;
  }
  return `${clock(h.from)}–${clock(h.to)}${dayText}`;
}

/**
 * The feed, checked: version 1 with a club that has a name, a price and its
 * coffees a week. Anything else is null, so the page never shows half an offer.
 * Joining stays shut unless the agent says it's open.
 */
export function parseAgentClub(raw: unknown): AgentClub | null {
  if (!isObject(raw) || raw.version !== 1 || !isObject(raw.business) || !isObject(raw.club)) return null;
  const { club } = raw;
  const name = text(club.name);
  const price = amount(club.price);
  const coffees = amount(club.coffees_per_week);
  const currency = (text(club.currency) ?? 'EUR').toUpperCase();
  if (!name || !price || !coffees || !Number.isInteger(coffees) || !/^[A-Z]{3}$/.test(currency)) return null;
  return {
    version: 1,
    business: { id: typeof raw.business.id === 'number' ? raw.business.id : 0, name: text(raw.business.name) ?? '' },
    club: {
      name,
      price,
      currency,
      coffees_per_week: coffees,
      unlimited: club.unlimited === true,
      daily: club.daily === true && club.unlimited !== true,
      hours: parseClubHours(club.hours),
      max_value: amount(club.max_value),
      taking_members: club.taking_members === true,
    },
  };
}

/** "€10" or "€4.50" ("10 €", "4,50 €" in Spanish): cents only when there are some. */
export function clubMoney(value: number, currency: string, lang: 'en' | 'es'): string {
  const digits = Number.isInteger(value) ? 0 : 2;
  return new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-IE', {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/**
 * "1 coffee a week for €10 a month", "1 coffee a day for €25 a month", or "Unlimited coffees (9:00–11:00) for €10 a
 * month", from the dictionary's forms of it.
 */
export function clubOfferLine(
  club: ClubOffer,
  copy: { offerOne: string; offerMany: string; offerDaily: string; offerUnlimited: string },
  lang: 'en' | 'es',
): string {
  const line = club.unlimited
    ? copy.offerUnlimited
    : club.daily
      ? copy.offerDaily
      : club.coffees_per_week === 1
        ? copy.offerOne
        : copy.offerMany;
  return line
    .replace('{n}', String(club.coffees_per_week))
    .replace('{hours}', club.hours ? ` (${clubHoursText(club.hours, lang)})` : '')
    .replace('{price}', clubMoney(club.price, club.currency, lang));
}
