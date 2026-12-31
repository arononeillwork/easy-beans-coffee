/**
 * The café's coffee club as the Business Agent sells it: what it costs a month
 * (Square charges it) and what it gives each day, week or month (the agent counts them). The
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
  /** Other times on Saturday and Sunday (those of them in `days`); left out when they're the same as the rest. */
  weekend?: { from: string; to: string };
}

/** What the club's coffees are counted over: the café's day, Monday to Sunday, or the calendar month. */
export type ClubPeriod = 'day' | 'week' | 'month';
const PERIODS: readonly unknown[] = ['day', 'week', 'month'];

/**
 * What the club gives: so many coffees a day, a week or a month. An agent from before `coffees` and `period`
 * sends only `coffees_per_week`, with `daily` for one a day. Null: none of them makes sense.
 */
export function clubAllowance(c: { coffees?: unknown; period?: unknown; coffees_per_week?: unknown; daily?: unknown }): { coffees: number; period: ClubPeriod } | null {
  const whole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1;
  if (whole(c.coffees) && PERIODS.includes(c.period)) return { coffees: c.coffees, period: c.period as ClubPeriod };
  if (c.daily === true) return { coffees: 1, period: 'day' };
  return whole(c.coffees_per_week) ? { coffees: c.coffees_per_week, period: 'week' } : null;
}

export interface ClubOffer {
  name: string;
  /** A month, in `currency`. */
  price: number;
  currency: string;
  /** So many free coffees each `period`. */
  coffees: number;
  period: ClubPeriod;
  /** About what it comes to a week, as the agent sends it. */
  coffees_per_week: number;
  /** As many coffees as they like at `hours`, one per order, rather than `coffees` a `period`. */
  unlimited: boolean;
  /** One coffee a day (`coffees` 1, `period` day); never with `unlimited`. */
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

/** A from and to that make sense, or null. */
function parseTimes(v: unknown): { from: string; to: string } | null {
  if (!isObject(v) || typeof v.from !== 'string' || typeof v.to !== 'string' || !HHMM.test(v.from) || !HHMM.test(v.to) || v.from >= v.to) return null;
  return { from: v.from, to: v.to };
}

/** The free coffee's times as the agent sends them, checked; anything else is null (shown without times). */
export function parseClubHours(v: unknown): ClubHours | null {
  const times = parseTimes(v);
  if (!isObject(v) || !times) return null;
  const weekend = parseTimes(v.weekend);
  // Weekend times that make no sense: no times at all, rather than the weekdays' said for the weekend.
  if (v.weekend && !weekend) return null;
  const days = Array.isArray(v.days) ? [...new Set(v.days)].filter((d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 7).sort() : [];
  return days.length ? { ...times, days, ...(weekend ? { weekend } : {}) } : null;
}

const DAY_NAMES = { en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], es: ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'] } as const;
/** Saturday and Sunday together. */
const BOTH_WEEKEND_DAYS = { en: 'Sat & Sun', es: 'sáb y dom' } as const;
const clock = (hhmm: string) => hhmm.replace(/^0(\d)/, '$1');

/**
 * As the club page shows the times of a club with other ones at weekends, a line for each: "Mon–Fri" 9:00–10:30, then "Sat–Sun" 10:00–11:30
 * ("lun–vie", "sáb–dom" in Spanish). Null when one set of times says it all ({@link clubHoursText}).
 */
export function clubWeekLines(h: ClubHours, lang: 'en' | 'es'): { days: string; times: string }[] | null {
  const weekdays = h.days.filter((d) => d < 6);
  const weekend = h.days.filter((d) => d >= 6);
  if (!h.weekend || !weekdays.length || !weekend.length) return null;
  const line = (t: { from: string; to: string }, days: number[]) => {
    const names = days.map((d) => DAY_NAMES[lang][d - 1]);
    const inARow = days.length > 1 && days[days.length - 1] - days[0] === days.length - 1;
    return { days: inARow ? `${names[0]}–${names[names.length - 1]}` : names.join(', '), times: `${clock(t.from)}–${clock(t.to)}` };
  };
  return [line(h, weekdays), line(h.weekend, weekend)];
}

/**
 * "9:00–11:00", with the days when they aren't every day: "9:00–11:00, Mon–Fri" ("lun–vie" in Spanish), as the agent
 * says them; with other times at weekends, both: "Mon–Fri 9:00–10:30 and Sat–Sun 10:00–11:30".
 */
export function clubHoursText(h: ClubHours, lang: 'en' | 'es'): string {
  const lines = clubWeekLines(h, lang);
  if (lines) return lines.map((l) => `${l.days} ${l.times}`).join(lang === 'es' ? ' y ' : ' and ');
  if (h.weekend) {
    const { weekend, ...rest } = h;
    return clubHoursText(h.days.every((d) => d >= 6) ? { ...weekend, days: h.days } : rest, lang);
  }
  const names = DAY_NAMES[lang];
  let dayText = '';
  if (h.days.length < 7) {
    const runs: number[][] = [];
    for (const d of h.days) {
      const last = runs[runs.length - 1];
      if (last && last[last.length - 1] === d - 1) last.push(d);
      else runs.push([d]);
    }
    dayText = `, ${runs.map((r) => (r.length > 2 ? `${names[r[0] - 1]}–${names[r[r.length - 1] - 1]}` : r.join() === '6,7' ? BOTH_WEEKEND_DAYS[lang] : r.map((d) => names[d - 1]).join(', '))).join(', ')}`;
  }
  return `${clock(h.from)}–${clock(h.to)}${dayText}`;
}

/**
 * The times a line each, as the pass shows them: "Weekdays 9:00–10:30" and "Weekends 10:00–11:30". The same
 * times every day the club runs are one line, as {@link clubHoursText} says them.
 */
export function clubHoursLines(h: ClubHours, lang: 'en' | 'es'): string[] {
  if (!h.weekend) return [clubHoursText(h, lang)];
  const weekdays = h.days.filter((d) => d < 6);
  const weekend = h.days.filter((d) => d >= 6);
  const words = lang === 'es' ? ['Entre semana', 'Fines de semana'] : ['Weekdays', 'Weekends'];
  const line = (from: string, to: string, days: number[], whole: number, word: string) =>
    days.length === whole ? `${word} ${clock(from)}–${clock(to)}` : clubHoursText({ from, to, days }, lang);
  return [
    ...(weekdays.length ? [line(h.from, h.to, weekdays, 5, words[0])] : []),
    ...(weekend.length ? [line(h.weekend.from, h.weekend.to, weekend, 2, words[1])] : []),
  ];
}

/**
 * The feed, checked: version 1 with a club that has a name, a price and its
 * coffees a day, a week or a month. Anything else is null, so the page never shows half an offer.
 * Joining stays shut unless the agent says it's open.
 */
export function parseAgentClub(raw: unknown): AgentClub | null {
  if (!isObject(raw) || raw.version !== 1 || !isObject(raw.business) || !isObject(raw.club)) return null;
  const { club } = raw;
  const name = text(club.name);
  const price = amount(club.price);
  const allowance = clubAllowance(club);
  const currency = (text(club.currency) ?? 'EUR').toUpperCase();
  if (!name || !price || !allowance || !/^[A-Z]{3}$/.test(currency)) return null;
  const unlimited = club.unlimited === true;
  const perWeek = amount(club.coffees_per_week);
  return {
    version: 1,
    business: { id: typeof raw.business.id === 'number' ? raw.business.id : 0, name: text(raw.business.name) ?? '' },
    club: {
      name,
      price,
      currency,
      ...allowance,
      coffees_per_week: perWeek && Number.isInteger(perWeek) ? perWeek : allowance.coffees,
      unlimited,
      daily: !unlimited && allowance.period === 'day' && allowance.coffees === 1,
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

/** The dictionary's forms of the offer: one coffee or {n}, for each period, and unlimited; and its small print. */
export interface OfferCopy {
  offerOne: string;
  offerMany: string;
  offerDaily: string;
  offerDailyMany: string;
  offerMonthly: string;
  offerMonthlyMany: string;
  offerUnlimited: string;
  anyCoffee: string;
  anyCoffeeAt: string;
}

/**
 * "1 coffee a week for €10 a month", "2 coffees a day for €25 a month", "4 coffees a month for €10 a month" or
 * "Unlimited coffees for €10 a month", from the dictionary's forms of it. The times aren't in it: a club with set
 * times gets a star after the line on the page, and the times in {@link clubSmallPrint}.
 */
export function clubOfferLine(club: Pick<ClubOffer, 'coffees' | 'period' | 'unlimited' | 'price' | 'currency'>, copy: OfferCopy, lang: 'en' | 'es'): string {
  const one = club.coffees === 1;
  const line = club.unlimited
    ? copy.offerUnlimited
    : club.period === 'day'
      ? one ? copy.offerDaily : copy.offerDailyMany
      : club.period === 'month'
        ? one ? copy.offerMonthly : copy.offerMonthlyMany
        : one ? copy.offerOne : copy.offerMany;
  return line.replace('{n}', String(club.coffees)).replace('{price}', clubMoney(club.price, club.currency, lang));
}

/**
 * The offer's small print: "Any coffee.", or for a club with set times "*Any coffee, 9:00–10:30." (with the days
 * when they aren't every day), the footnote to the offer line's star.
 */
export function clubSmallPrint(club: Pick<ClubOffer, 'hours'>, copy: OfferCopy, lang: 'en' | 'es'): string {
  return club.hours ? copy.anyCoffeeAt.replace('{hours}', clubHoursText(club.hours, lang)) : copy.anyCoffee;
}
