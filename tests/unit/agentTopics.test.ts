import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { builtInTopics, parseAgentTopics, topicKeys, topicsFor } from '@/features/newsletter/agentTopics';
import { getAgentTopics } from '@/server/businessAgent/topicsFeed';
import { INTEREST_KEYS } from '@/shared/lib/interests';
import { en } from '@/i18n/content/en';
import { es } from '@/i18n/content/es';

/**
 * The subscribe popup's topics, read live from the Business Agent
 * (src/features/newsletter/agentTopics.ts, src/server/businessAgent/topicsFeed.ts):
 * the agent's topics worded for the page's language, the last ones read while
 * it can't be asked, and the site's own list until it has been read once.
 *
 * Run with `npm run test:unit`.
 */

const realFetch = globalThis.fetch;
const savedEnv = { ...process.env };
let urls: string[] = [];
let answers: Array<() => Promise<Response>> = [];
const realWarn = console.warn;

const json = (body: unknown, status = 200) => async () =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const down = async (): Promise<Response> => {
  throw new Error('connect ECONNREFUSED');
};

const feed = {
  version: 1,
  business: { id: 1 },
  topics: [
    { key: 'english', label: 'Learning English', labels: { en: 'Learning English', es: 'Aprender inglés' } },
    { key: 'offers', label: 'Offers', labels: { en: 'Offers', es: 'Ofertas' } },
    { key: 'dropshipping', label: 'Dropshipping', labels: { en: 'Dropshipping', es: 'Dropshipping' } },
  ],
  ask_name: false,
  ask_phone: true,
  generated_at: '2026-12-12T22:00:00.000Z',
};

beforeEach(() => {
  urls = [];
  answers = [];
  process.env.BUSINESS_AGENT_TOPICS_URL = 'https://agent.test/api/site/1/newsletter/topics';
  globalThis.fetch = (async (input: string | URL | Request) => {
    urls.push(String(input));
    const next = answers.shift();
    return next ? next() : new Response('{}', { status: 500 });
  }) as typeof fetch;
  console.warn = () => {};
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...savedEnv };
  console.warn = realWarn;
});

test('the agent’s topics become the popup’s chips, worded for the page', () => {
  const topics = parseAgentTopics(feed);
  assert.deepEqual(topicsFor(topics, 'en', en.popup.interests), [
    { key: 'english', label: 'Learning English' },
    { key: 'offers', label: 'Offers' },
    { key: 'dropshipping', label: 'Dropshipping' },
  ]);
  assert.deepEqual(
    topicsFor(topics, 'es', es.popup.interests).map((t) => t.label),
    ['Aprender inglés', 'Ofertas', 'Dropshipping'],
  );
  assert.deepEqual(topicKeys(topics), ['english', 'offers', 'dropshipping']);
});

test('with nothing read from the agent, the site’s own topics stand in', () => {
  assert.deepEqual(topicsFor(null, 'en', en.popup.interests), builtInTopics(en.popup.interests));
  assert.deepEqual(builtInTopics(es.popup.interests)[0], { key: 'coffee', label: 'Trucos de café' });
  assert.deepEqual(topicKeys(null), INTEREST_KEYS);
});

test('a topic without its words in one language uses its label; a broken one is left out, not the rest', () => {
  const topics = parseAgentTopics({
    version: 1,
    topics: [
      { key: 'events', label: 'Events', labels: { es: 'Eventos' } },
      { key: 'Bad Key!', label: 'Nope', labels: {} },
      { key: 'events', label: 'Twice', labels: {} },
      { key: 'menu', labels: {} },
      'not a topic',
    ],
  });
  assert.deepEqual(topics?.topics, [{ key: 'events', labels: { en: 'Events', es: 'Eventos' } }]);
});

test('anything that isn’t the feed (version 1) is no feed', () => {
  for (const raw of [null, 'x', {}, { version: 2, topics: [] }, { version: 1, topics: 'x' }]) {
    assert.equal(parseAgentTopics(raw), null, JSON.stringify(raw));
  }
});

test('read from the agent’s address, and the last topics kept while it can’t be asked', async () => {
  answers = [down];
  assert.equal(await getAgentTopics(), null);
  answers = [json(feed)];
  assert.deepEqual(topicKeys(await getAgentTopics()), ['english', 'offers', 'dropshipping']);
  assert.match(urls[1], /agent\.test\/api\/site\/1\/newsletter\/topics/);
  for (const answer of [json({ error: 'unavailable' }, 503), json({ error: 'off' }, 404), down, json({ version: 9 })]) {
    answers = [answer];
    assert.deepEqual(topicKeys(await getAgentTopics()), ['english', 'offers', 'dropshipping']);
  }
});

test('switched off here: nothing is asked', async () => {
  process.env.BUSINESS_AGENT_TOPICS_URL = 'off';
  assert.equal(await getAgentTopics(), null);
  assert.equal(urls.length, 0);
});
