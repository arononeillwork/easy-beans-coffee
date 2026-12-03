import test from 'node:test';
import assert from 'node:assert/strict';
import { contractWords, descriptionIn, jobFacts, paragraphs, parseAgentJobs } from '@/features/jobs/agentJobs';

/**
 * Jobs from the Business Agent's jobs feed. What must hold: a job written in
 * both languages shows each visitor the half in the language the site is in
 * (the ES / EN toggle), one written once shows the same to everyone, and a
 * job open to part or full time says so.
 *
 * Run with `npm run test:unit`.
 */

const BOTH = [
  'Español',
  '',
  'Hay gente que hace café.',
  '',
  'Lo que harás:',
  '• Espressos',
  '',
  'English',
  '',
  'Some people make coffee.',
  '',
  'What you’ll do:',
  '• Espresso',
].join('\n');

test('a job written in both languages shows each site its own half', () => {
  assert.equal(descriptionIn(BOTH, 'es'), 'Hay gente que hace café.\n\nLo que harás:\n• Espressos');
  assert.equal(descriptionIn(BOTH, 'en'), 'Some people make coffee.\n\nWhat you’ll do:\n• Espresso');
  assert.deepEqual(paragraphs(descriptionIn(BOTH, 'en')), ['Some people make coffee.', 'What you’ll do:\n• Espresso']);
});

test('the language lines can be written however the owner writes them', () => {
  for (const [es, en] of [['— Español —', '— In English —'], ['[ES]', '[EN]'], ['ES:', 'EN:'], ['🇪🇸 Castellano', '🇬🇧 English'], ['en español', 'en inglés']]) {
    const text = `${es}\nHola.\n\n${en}\nHello.`;
    assert.equal(descriptionIn(text, 'es'), 'Hola.', es);
    assert.equal(descriptionIn(text, 'en'), 'Hello.', en);
  }
});

test('only one language named: what comes before it is the other one', () => {
  const text = 'Buscamos barista.\n\nEnglish\nWe’re looking for a barista.';
  assert.equal(descriptionIn(text, 'es'), 'Buscamos barista.');
  assert.equal(descriptionIn(text, 'en'), 'We’re looking for a barista.');
});

test('both named: what comes before them is for both', () => {
  const text = '☕️ Easy Beans\n\nEspañol\nHola.\n\nEnglish\nHello.';
  assert.equal(descriptionIn(text, 'es'), '☕️ Easy Beans\n\nHola.');
  assert.equal(descriptionIn(text, 'en'), '☕️ Easy Beans\n\nHello.');
});

test('written once, everyone reads the same; missing a language, the other one rather than nothing', () => {
  const once = 'Weekends and some weekday mornings.\n\nYou love good coffee and good people.';
  assert.equal(descriptionIn(once, 'es'), once);
  assert.equal(descriptionIn(once, 'en'), once);
  assert.equal(descriptionIn('English\nHello.', 'es'), 'Hello.');
  assert.equal(descriptionIn(null, 'es'), null);
  assert.equal(descriptionIn('  ', 'en'), null);
});

test('words that only start a line aren’t a language line', () => {
  const text = 'Es una cafetería pequeña.\nEnglish speakers welcome.';
  assert.equal(descriptionIn(text, 'en'), text);
});

test('a job open to part or full time says so, in each language', () => {
  const feed = parseAgentJobs({
    version: 1,
    business: { id: 1, name: 'Easy Beans Coffee' },
    jobs: [{ id: 'b513967d-92ee-49cb-a164-a0343f6832c4', title: 'Barista', contract: 'part_or_full_time', hours_per_week: null, pay: null, opened_on: '2026-11-20' }],
    apply: { cv_max_bytes: 10485760, cv_accept: '.pdf' },
    contact: null,
  });
  const job = feed!.jobs[0];
  assert.equal(job.contract, 'part_or_full_time');
  assert.deepEqual(jobFacts(job, 'en'), ['Part or full time']);
  assert.deepEqual(jobFacts(job, 'es'), ['Media jornada o completa']);
  assert.equal(contractWords('part_time', 'en'), 'Part time');
});
