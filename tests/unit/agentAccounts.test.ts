import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cancelClub, clubAllowsDeletion, clubApiHealth, clubFor, joinClub, readClub } from '@/server/businessAgent/accounts';

/**
 * The coffee club on the account page, read from the Business Agent
 * (src/server/businessAgent/accounts.ts). What must hold: it asks with the
 * website key, the email only in the body and said to be checked; someone the
 * agent doesn't know is synced first (with their Square customer); and an agent
 * that's off, down or says no is simply no club card, never a thrown error or
 * an address in the logs.
 *
 * Run with `npm run test:unit`.
 */

const realFetch = globalThis.fetch;
const savedEnv = { ...process.env };
let calls: { url: string; body: Record<string, unknown>; auth: string | null }[] = [];
let answers: Array<() => Promise<Response>> = [];
let logged: unknown[][] = [];
const realError = console.error;
const realWarn = console.warn;

const json = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const club = {
  name: 'Coffee club', price: 10, currency: 'EUR', coffees_per_week: 1, join_url: null,
  pass: { standing: 'active', used_this_week: 0, left_this_week: 1, week_start: '2026-11-23', started_on: '2026-11-01', ends_on: null, card_code: '7Q2K9XMB' },
};

beforeEach(() => {
  calls = [];
  answers = [];
  logged = [];
  process.env.BUSINESS_AGENT_SITE_URL = 'https://agent.test/api/site/1';
  process.env.BUSINESS_AGENT_NEWSLETTER_KEY = 'nl_test_key';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), body: JSON.parse(String(init?.body ?? '{}')), auth: headers.get('authorization') });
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

const person = { email: '  Lucia@Example.COM ', squareCustomerId: 'SQC1', name: 'Lucía García' };

test('a member: the summary’s club, asked with the key and the email in the body only', async () => {
  answers = [json({ customer: { id: 'c1', first_name: 'Lucía' }, club })];
  assert.deepEqual(await clubFor(person), club);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://agent.test/api/site/1/account/summary');
  assert.equal(calls[0].auth, 'Bearer nl_test_key');
  assert.deepEqual(calls[0].body, { email: 'lucia@example.com', email_verified: true });
});

test('a business without a club: no card', async () => {
  answers = [json({ customer: { id: 'c1', first_name: 'Lucía' } })];
  assert.equal(await clubFor(person), null);
});

test('someone the agent doesn’t know yet is synced first, with their Square customer, then read', async () => {
  answers = [json({ customer: null }), json({ customer_id: 'c9', created: true, is_rep: false, ignored: [] }), json({ customer: { id: 'c9', first_name: 'Lucía' }, club })];
  assert.deepEqual(await clubFor(person), club);
  assert.deepEqual(calls.map((c) => c.url.split('/').slice(-2).join('/')), ['account/summary', 'account/sync', 'account/summary']);
  assert.deepEqual(calls[1].body, { email: 'lucia@example.com', email_verified: true, name: 'Lucía García', square_customer_id: 'SQC1' });
});

test('off, no key, accounts not on, or the agent down: no card, nothing thrown, no address logged', async () => {
  process.env.BUSINESS_AGENT_SITE_URL = 'off';
  assert.equal(await clubFor(person), null);
  assert.equal(calls.length, 0);

  process.env.BUSINESS_AGENT_SITE_URL = 'https://agent.test/api/site/1';
  delete process.env.BUSINESS_AGENT_NEWSLETTER_KEY;
  assert.equal(await clubFor(person), null);
  assert.equal(calls.length, 0);

  process.env.BUSINESS_AGENT_NEWSLETTER_KEY = 'nl_test_key';
  answers = [json({ error: 'This business doesn’t have accounts on its website.' }, 404)];
  assert.equal(await clubFor(person), null);
  const refused = async () => { throw new Error('connect ECONNREFUSED'); };
  answers = [refused, refused];
  assert.equal(await clubFor(person), null);
  answers = [json({ customer: null }), json({ error: 'nope' }, 503), json({ error: 'nope' }, 503)];
  assert.equal(await clubFor(person), null);

  assert.ok(logged.length >= 3);
  assert.ok(!JSON.stringify(logged).toLowerCase().includes('lucia@example.com'));
});

test('a declined first payment: the club as the agent sends it, with the page to pay it', async () => {
  const failed = { ...club, pass: null, payment_failed: { first_month: true, pay_url: 'https://app.squareup.com/pay-invoice/inv-1' } };
  answers = [json({ customer: { id: 'c1' }, club: failed })];
  assert.deepEqual(await clubFor(person), failed);
});

test('joining again after a declined first payment: told so, with Square’s page to pay it (https only)', async () => {
  answers = [json({ error: 'payment_failed', pay_url: 'https://app.squareup.com/pay-invoice/inv-1' }, 409)];
  assert.deepEqual(await joinClub(person.email, 'https://www.easybeanscoffee.com/en/account?club=joined'),
    { error: 'payment_failed', pay_url: 'https://app.squareup.com/pay-invoice/inv-1' });
  answers = [json({ error: 'payment_failed', pay_url: 'http://example.com/pay' }, 409)];
  assert.deepEqual(await joinClub(person.email, 'https://www.easybeanscoffee.com/en/account?club=joined'), { error: 'payment_failed', pay_url: null });
  answers = [json({ error: 'payment_failed' }, 409)];
  assert.deepEqual(await joinClub(person.email, 'https://www.easybeanscoffee.com/en/account?club=joined'), { error: 'payment_failed', pay_url: null });
  // Still a member: as before.
  answers = [json({ error: 'already_a_member' }, 409)];
  assert.deepEqual(await joinClub(person.email, 'https://www.easybeanscoffee.com/en/account?club=joined'), { error: 'already_a_member' });
});

/**
 * Staying up. The agent having a bad minute must not cost a member their barcode: a read that fails for a passing
 * reason is asked once more, and one that still fails is "unavailable" (the page keeps the pass it last read),
 * never mistaken for "no club".
 */
const down = async () => { throw new Error('The operation was aborted due to timeout'); };

test('the agent misses once (no answer, 503, 502, 429): asked again, and the member gets their pass', async () => {
  for (const miss of [down, json({ error: 'unavailable' }, 503), json({}, 502), json({ error: 'slow down' }, 429)]) {
    calls = [];
    answers = [miss, json({ customer: { id: 'c1' }, club })];
    assert.deepEqual(await readClub(person), { state: 'ok', club });
    assert.equal(calls.length, 2);
    assert.ok(calls.every((c) => c.url.endsWith('/account/summary')));
  }
});

test('the agent down: "unavailable", not "no club", after two tries and no more', async () => {
  answers = [down, down, json({ customer: { id: 'c1' }, club })];
  assert.deepEqual(await readClub(person), { state: 'unavailable' });
  assert.equal(calls.length, 2);

  calls = [];
  answers = [json({ error: 'unavailable' }, 503), json({ error: 'unavailable' }, 503)];
  assert.deepEqual(await readClub(person), { state: 'unavailable' });
  assert.equal(calls.length, 2);
});

test('the sync missing once is asked again too; failing twice is "unavailable"', async () => {
  answers = [json({ customer: null }), down, json({ customer_id: 'c9' }), json({ customer: { id: 'c9' }, club })];
  assert.deepEqual(await readClub(person), { state: 'ok', club });
  answers = [json({ customer: null }), down, down];
  assert.deepEqual(await readClub(person), { state: 'unavailable' });
});

test('a clear no is settled, and never asked twice: accounts off in the agent (404), a wrong key (401), switched off here', async () => {
  for (const status of [404, 401, 400]) {
    calls = [];
    answers = [json({ error: 'no' }, status)];
    assert.deepEqual(await readClub(person), { state: 'ok', club: null });
    assert.equal(calls.length, 1);
  }
  process.env.BUSINESS_AGENT_SITE_URL = 'off';
  assert.deepEqual(await readClub(person), { state: 'ok', club: null });
});

test('a café with no club, answered clearly: "ok" with no club', async () => {
  answers = [json({ customer: { id: 'c1' } })];
  assert.deepEqual(await readClub(person), { state: 'ok', club: null });
});

test('joining is never asked twice: a second ask could make a second checkout', async () => {
  answers = [down, json({ url: 'https://square.link/u/again' })];
  assert.deepEqual(await joinClub(person.email, 'https://www.easybeanscoffee.com/en/account?club=joined'), { error: 'unavailable' });
  assert.equal(calls.length, 1);
});

test('the uptime check asks about nobody, once, and says what it saw', async () => {
  answers = [json({ customer: null })];
  const up = await clubApiHealth();
  assert.equal(up.ok, true);
  assert.equal(up.outcome, 'ok');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://agent.test/api/site/1/account/summary');
  assert.deepEqual(calls[0].body, { email: 'uptime-check@easybeanscoffee.com', email_verified: true });

  calls = [];
  answers = [json({ error: 'unavailable' }, 503), json({ customer: null })];
  assert.deepEqual({ ...(await clubApiHealth()), ms: 0 }, { ok: false, outcome: 'http_503', ms: 0 });
  assert.equal(calls.length, 1);

  answers = [down];
  assert.equal((await clubApiHealth()).outcome, 'unreachable');
  delete process.env.BUSINESS_AGENT_NEWSLETTER_KEY;
  assert.equal((await clubApiHealth()).outcome, 'no_key');
});

test('cancelling: asked once with the key and the email in the body, and the last day comes back', async () => {
  answers = [json({ cancelled: true, ends_on: '2026-12-25' })];
  assert.deepEqual(await cancelClub(person.email), { cancelled: true, ends_on: '2026-12-25' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://agent.test/api/site/1/account/club/cancel');
  assert.equal(calls[0].auth, 'Bearer nl_test_key');
  assert.deepEqual(calls[0].body, { email: 'lucia@example.com', email_verified: true });
});

test('cancelling never says it’s done unless the agent did; no address logged', async () => {
  answers = [json({ error: 'not_a_member' }, 409)];
  assert.deepEqual(await cancelClub(person.email), { error: 'not_a_member' });
  for (const miss of [down, json({ error: 'x' }, 503), json({ error: 'x' }, 404), json({}), json(null)]) {
    answers = [miss];
    assert.deepEqual(await cancelClub(person.email), { error: 'unavailable' });
  }
  assert.ok(!JSON.stringify(logged).toLowerCase().includes('lucia'));
});

test('deleting the account: never with a membership still being charged; a cancelled one, or none, is fine', async () => {
  const withPass = (pass: object) => json({ customer: { id: 'c1' }, club: { ...club, pass: { ...club.pass, ...pass } } });
  answers = [withPass({})];
  assert.equal(await clubAllowsDeletion(person.email), 'active_membership');
  for (const standing of ['payment_failed', 'paused', 'pending']) {
    answers = [withPass({ standing })];
    assert.equal(await clubAllowsDeletion(person.email), 'active_membership', standing);
  }
  answers = [withPass({ standing: 'ending', ends_on: '2026-12-25' })];
  assert.equal(await clubAllowsDeletion(person.email), 'yes');
  answers = [json({ customer: { id: 'c1' }, club: { ...club, pass: null } })];
  assert.equal(await clubAllowsDeletion(person.email), 'yes');
  // Unknown to the agent: fine, and not added to it on their way out.
  calls = [];
  answers = [json({ customer: null })];
  assert.equal(await clubAllowsDeletion(person.email), 'yes');
  assert.equal(calls.length, 1);
});

test('deleting the account when the agent can’t say: not yet, rather than a membership left charging', async () => {
  for (const miss of [down, json({}, 503), json({}, 401)]) {
    answers = [miss, miss];
    assert.equal(await clubAllowsDeletion(person.email), 'unavailable');
  }
  answers = [json({}, 404)];
  assert.equal(await clubAllowsDeletion(person.email), 'yes');
});

test('deleting the account after a declined sign-up: Square is told to stop trying the card first', async () => {
  const declined = json({ customer: { id: 'c1' }, club: { ...club, pass: null, payment_failed: { first_month: true, pay_url: null } } });
  answers = [declined, json({ cancelled: true, ends_on: null })];
  assert.equal(await clubAllowsDeletion(person.email), 'yes');
  assert.ok(calls.at(-1)!.url.endsWith('/account/club/cancel'));
  answers = [declined, json({}, 503)];
  assert.equal(await clubAllowsDeletion(person.email), 'unavailable');
});
