import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { clubAllowance, clubHoursLines, clubHoursText, clubMoney, clubOfferLine, clubSmallPrint, clubWeekLines, parseAgentClub, parseClubHours } from '@/features/club/agentClub';
import { joinClub } from '@/server/businessAgent/accounts';
import { getAgentClub } from '@/server/businessAgent/clubFeed';
import { en } from '@/i18n/content/en';
import { es } from '@/i18n/content/es';

/**
 * Selling the coffee club. The public club feed
 * (src/server/businessAgent/clubFeed.ts): kept while the agent is down, dropped
 * when it says there's no club. And joining
 * (src/server/businessAgent/accounts.ts): asked with the website key, the email
 * only in the body, the agent's two "no"s passed on, anything else
 * "unavailable", never a thrown error or an address in the logs.
 *
 * Run with `npm run test:unit`.
 */

const realFetch = globalThis.fetch;
const savedEnv = { ...process.env };
let calls: { url: string; method: string; body: Record<string, unknown>; auth: string | null }[] = [];
let answers: Array<() => Promise<Response>> = [];
let logged: unknown[][] = [];
const realError = console.error;
const realWarn = console.warn;

const json = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const down = async (): Promise<Response> => {
  throw new Error('connect ECONNREFUSED');
};

beforeEach(() => {
  calls = [];
  answers = [];
  logged = [];
  process.env.BUSINESS_AGENT_SITE_URL = 'https://agent.test/api/site/1';
  process.env.BUSINESS_AGENT_NEWSLETTER_KEY = 'nl_test_key';
  process.env.BUSINESS_AGENT_CLUB_URL = 'https://agent.test/api/site/1/club';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      body: JSON.parse(String(init?.body ?? '{}')),
      auth: headers.get('authorization'),
    });
    const next = answers.shift();
    return next ? next() : new Response('{}', { status: 500 });
  }) as typeof fetch;
  console.error = (...args: unknown[]) => { logged.push(args); };
  console.warn = (...args: unknown[]) => { logged.push(args); };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...savedEnv };
  console.error = realError;
  console.warn = realWarn;
});

const REDIRECT = 'https://cafe.test/en/account?club=joined';
const join = () => joinClub('  Lucia@Example.COM ', REDIRECT);

test('joining: Square’s checkout link, asked with the key and the email in the body only', async () => {
  answers = [json({ url: 'https://square.link/u/abc123' })];
  assert.deepEqual(await join(), { url: 'https://square.link/u/abc123' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://agent.test/api/site/1/account/club/join');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].auth, 'Bearer nl_test_key');
  assert.deepEqual(calls[0].body, { email: 'lucia@example.com', email_verified: true, redirect_url: REDIRECT });
});

test('the agent’s two clear noes are passed on', async () => {
  for (const error of ['already_a_member', 'not_taking_members'] as const) {
    answers = [json({ error }, 409)];
    assert.deepEqual(await join(), { error });
  }
  assert.equal(logged.length, 0);
});

test('anything else is "unavailable": nothing thrown, no address logged', async () => {
  const unavailable = { error: 'unavailable' };

  process.env.BUSINESS_AGENT_SITE_URL = 'off';
  assert.deepEqual(await join(), unavailable);
  process.env.BUSINESS_AGENT_SITE_URL = 'https://agent.test/api/site/1';
  delete process.env.BUSINESS_AGENT_NEWSLETTER_KEY;
  assert.deepEqual(await join(), unavailable);
  assert.equal(calls.length, 0);
  process.env.BUSINESS_AGENT_NEWSLETTER_KEY = 'nl_test_key';

  for (const answer of [
    json({ fields: ['redirect_url'] }, 400),
    json({ error: 'unauthorised' }, 401),
    json({ error: 'email_not_verified' }, 403),
    json({ error: 'Not found' }, 404),
    json({ error: 'something_new' }, 409),
    json({}, 500),
    async () => new Response('<html>Bad gateway</html>', { status: 502 }),
    async () => new Response('not json', { status: 200 }),
    json(null),
    json({}),
    json({ url: 'javascript:alert(1)' }),
    down,
  ]) {
    answers = [answer];
    assert.deepEqual(await join(), unavailable);
  }

  assert.ok(logged.length >= 12);
  assert.ok(!JSON.stringify(logged).toLowerCase().includes('lucia@example.com'));
});

const feed = {
  version: 1,
  business: { id: 1, name: 'Easy Beans Coffee' },
  club: { name: 'Coffee club', price: 10, currency: 'EUR', coffees_per_week: 1, max_value: 5, taking_members: true, signup_url: null },
  generated_at: '2026-11-26T09:00:00Z',
};

test('the club feed is checked: half an offer is no offer, and joining is shut unless said open', () => {
  assert.deepEqual(parseAgentClub(feed)?.club, {
    name: 'Coffee club', price: 10, currency: 'EUR', coffees: 1, period: 'week', coffees_per_week: 1, unlimited: false, daily: false, hours: null, max_value: 5,
    taking_members: true,
  });
  assert.equal(parseAgentClub({ ...feed, club: { ...feed.club, taking_members: undefined } })?.club.taking_members, false);
  assert.equal(parseAgentClub({ ...feed, club: { ...feed.club, max_value: null } })?.club.max_value, null);
  for (const broken of [
    null,
    { ...feed, version: 2 },
    { ...feed, club: undefined },
    { ...feed, club: { ...feed.club, name: ' ' } },
    { ...feed, club: { ...feed.club, price: '10' } },
    { ...feed, club: { ...feed.club, coffees_per_week: 0 } },
    { ...feed, club: { ...feed.club, currency: 'euros' } },
  ]) {
    assert.equal(parseAgentClub(broken), null);
  }
});

test('the offer in words, in both languages', () => {
  const { club } = parseAgentClub(feed)!;
  assert.equal(clubOfferLine(club, en.club, 'en'), '1 coffee a week for €10 a month');
  assert.equal(clubOfferLine({ ...club, coffees: 3 }, en.club, 'en'), '3 coffees a week for €10 a month');
  // Intl puts a no-break space before the euro sign in Spanish.
  assert.equal(clubOfferLine(club, es.club, 'es').replace(/ /g, ' '), '1 café a la semana por 10 € al mes');
  assert.equal(clubMoney(4.5, 'EUR', 'en'), '€4.50');
});

test('the feed keeps the last club while the agent is down, and drops it when there is none', async () => {
  answers = [down];
  assert.equal(await getAgentClub(), null);
  answers = [json(feed)];
  assert.equal((await getAgentClub())?.club.name, 'Coffee club');
  answers = [json({ error: 'unavailable' }, 503)];
  assert.equal((await getAgentClub())?.club.name, 'Coffee club');
  answers = [down];
  assert.equal((await getAgentClub())?.club.name, 'Coffee club');
  answers = [json({ error: 'Not found' }, 404)];
  assert.equal(await getAgentClub(), null);
  // And it stays gone while the agent is then down.
  answers = [down];
  assert.equal(await getAgentClub(), null);
});

test('one coffee a day: read from the feed and said in words, in both languages, never with unlimited', () => {
  const club = parseAgentClub({ ...feed, club: { ...feed.club, coffees: 1, period: 'day', daily: true, coffees_per_week: 7 } })!.club;
  assert.deepEqual([club.coffees, club.period, club.daily, club.coffees_per_week], [1, 'day', true, 7]);
  assert.equal(clubOfferLine(club, en.club, 'en'), '1 coffee a day for €10 a month');
  assert.equal(clubOfferLine(club, es.club, 'es').replace(/\u00a0/g, ' '), '1 café al día por 10 € al mes');
  // Any coffee; at set times, the times go in the small print (the footnote to the offer's star), not the offer line.
  assert.equal(clubSmallPrint(club, en.club, 'en'), 'Any coffee.');
  assert.equal(clubSmallPrint(club, es.club, 'es'), 'Cualquier café.');
  const mornings = { ...club, hours: { from: '09:00', to: '10:30', days: [1, 2, 3, 4, 5, 6, 7] } };
  assert.equal(clubOfferLine(mornings, en.club, 'en'), '1 coffee a day for €10 a month');
  assert.equal(clubSmallPrint(mornings, en.club, 'en'), '*Any coffee, 9:00–10:30.');
  assert.equal(clubSmallPrint(mornings, es.club, 'es'), '*Cualquier café, 9:00–10:30.');
  const weekdays = { ...club, hours: { from: '09:00', to: '11:00', days: [1, 2, 3, 4, 5] } };
  assert.equal(clubSmallPrint(weekdays, en.club, 'en'), '*Any coffee, 9:00–11:00, Mon–Fri.');
  // An agent from before coffees and period: one a day (daily), or so many a week; unlimited wins if both ever came.
  const before = parseAgentClub({ ...feed, club: { ...feed.club, daily: true, coffees_per_week: 7 } })!.club;
  assert.deepEqual([before.coffees, before.period, before.daily], [1, 'day', true]);
  assert.deepEqual([parseAgentClub(feed)!.club.coffees, parseAgentClub(feed)!.club.period, parseAgentClub(feed)!.club.daily], [1, 'week', false]);
  assert.equal(parseAgentClub({ ...feed, club: { ...feed.club, daily: true, unlimited: true } })!.club.daily, false);
});

test('so many a day, a week or a month: read from the feed and said in words, in both languages', () => {
  const read = (more: object) => parseAgentClub({ ...feed, club: { ...feed.club, ...more } })!.club;
  const twoADay = read({ coffees: 2, period: 'day', coffees_per_week: 14 });
  assert.deepEqual([twoADay.coffees, twoADay.period, twoADay.daily], [2, 'day', false]);
  assert.equal(clubOfferLine(twoADay, en.club, 'en'), '2 coffees a day for €10 a month');
  assert.equal(clubOfferLine(twoADay, es.club, 'es').replace(/\u00a0/g, ' '), '2 cafés al día por 10 € al mes');
  const fourAMonth = read({ coffees: 4, period: 'month', coffees_per_week: 1 });
  assert.equal(clubOfferLine(fourAMonth, en.club, 'en'), '4 coffees a month for €10 a month');
  // Set times leave the offer line as it is: they're in the small print.
  const fourMornings = { ...fourAMonth, hours: { from: '09:00', to: '11:00', days: [1, 2, 3, 4, 5, 6, 7] } };
  assert.equal(clubOfferLine(fourMornings, es.club, 'es').replace(/\u00a0/g, ' '), '4 cafés al mes por 10 € al mes');
  assert.equal(clubOfferLine(read({ coffees: 1, period: 'month' }), en.club, 'en'), '1 coffee a month for €10 a month');
  assert.equal(clubOfferLine(read({ coffees: 3, period: 'week', coffees_per_week: 3 }), en.club, 'en'), '3 coffees a week for €10 a month');
  // A period that isn't one, or no coffees: the old fields, or no offer.
  assert.deepEqual([read({ coffees: 2, period: 'fortnight' }).coffees, read({ coffees: 2, period: 'fortnight' }).period], [1, 'week']);
  assert.equal(parseAgentClub({ ...feed, club: { ...feed.club, coffees: 0, period: 'day', coffees_per_week: undefined } }), null);
  assert.deepEqual(clubAllowance({ coffees: 4, period: 'month' }), { coffees: 4, period: 'month' });
  assert.equal(clubAllowance({}), null);
});

test('unlimited coffees at set times: read from the feed and said in words, in both languages', () => {
  const morning = { from: '09:00', to: '11:00', days: [1, 2, 3, 4, 5, 6, 7] };
  const club = parseAgentClub({ ...feed, club: { ...feed.club, unlimited: true, hours: morning } })!.club;
  assert.equal(club.unlimited, true);
  assert.deepEqual(club.hours, morning);
  assert.equal(clubOfferLine(club, en.club, 'en'), 'Unlimited coffees for €10 a month');
  assert.equal(clubOfferLine(club, es.club, 'es').replace(/\u00a0/g, ' '), 'Cafés ilimitados por 10 € al mes');
  assert.equal(clubSmallPrint(club, en.club, 'en'), '*Any coffee, 9:00–11:00.');
  // Weekdays only, as the agent says them.
  assert.equal(clubHoursText({ from: '08:30', to: '10:00', days: [1, 2, 3, 4, 5] }, 'en'), '8:30–10:00, Mon–Fri');
  assert.equal(clubHoursText({ from: '08:30', to: '10:00', days: [6, 7] }, 'es'), '8:30–10:00, sáb y dom');
  // Times that don't make sense are left out rather than shown wrong.
  for (const broken of [{ from: '11:00', to: '09:00', days: [1] }, { from: '9', to: '11:00', days: [1] }, { from: '09:00', to: '11:00', days: [] }, 'mornings']) {
    assert.equal(parseClubHours(broken), null);
  }
});

test('other times at weekends: both are said, on the page and in the small print', () => {
  const hours = { from: '09:00', to: '10:30', days: [1, 2, 3, 4, 5, 6, 7], weekend: { from: '10:00', to: '11:30' } };
  assert.deepEqual(parseClubHours(hours), hours);
  assert.equal(clubHoursText(hours, 'en'), 'Mon–Fri 9:00–10:30 and Sat–Sun 10:00–11:30');
  assert.deepEqual(clubWeekLines(hours, 'es'), [{ days: 'lun–vie', times: '9:00–10:30' }, { days: 'sáb–dom', times: '10:00–11:30' }]);
  assert.equal(clubWeekLines({ from: '09:00', to: '10:30', days: hours.days }, 'en'), null);
  assert.equal(clubHoursText({ ...hours, days: [6, 7] }, 'en'), '10:00–11:30, Sat & Sun');
  assert.equal(clubHoursText({ ...hours, days: [1, 3, 5] }, 'en'), '9:00–10:30, Mon, Wed, Fri');
  assert.equal(clubHoursText({ ...hours, days: [1, 2, 3, 4, 5, 6] }, 'es'), 'lun–vie 9:00–10:30 y sáb 10:00–11:30');
  // Never the weekdays' times said for the weekend: weekend times that make no sense are no times at all.
  assert.equal(parseClubHours({ ...hours, weekend: { from: '12:00', to: '11:30' } }), null);
  // None: as before, with nothing added.
  assert.deepEqual(parseClubHours({ ...hours, weekend: undefined }), { from: '09:00', to: '10:30', days: hours.days });
});

test('the pass has the times a line each: weekdays, then weekends', () => {
  const hours = { from: '09:00', to: '10:30', days: [1, 2, 3, 4, 5, 6, 7], weekend: { from: '10:00', to: '11:30' } };
  assert.deepEqual(clubHoursLines(hours, 'en'), ['Weekdays 9:00–10:30', 'Weekends 10:00–11:30']);
  assert.deepEqual(clubHoursLines(hours, 'es'), ['Entre semana 9:00–10:30', 'Fines de semana 10:00–11:30']);
  assert.deepEqual(clubHoursLines({ ...hours, days: [1, 2, 3, 4, 5, 6] }, 'en'), ['Weekdays 9:00–10:30', '10:00–11:30, Sat']);
  assert.deepEqual(clubHoursLines({ from: '09:00', to: '11:00', days: [1, 2, 3, 4, 5, 6, 7] }, 'en'), ['9:00–11:00']);
});
