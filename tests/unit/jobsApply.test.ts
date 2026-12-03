import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLanguages, instagramHandle, instagramProfile, languageLabel } from '@/features/jobs/agentJobs';
import { readApplicationForm, theirsToFix } from '@/features/jobs/applicationForm';

/**
 * Applying on the site with just an Instagram. What must hold: whatever they
 * type or paste for it (their @, the link the app shares) goes to the
 * Business Agent's Hiring board as their username, which is enough to apply
 * on its own; without it, a name and an email are; and an agent from before
 * that asks for an email never turns the visitor away for it.
 *
 * Run with `npm run test:unit`.
 */

const form = (fields: Record<string, string>, languages: string[] = []) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ consent: 'yes', lang: 'en', ...fields })) f.set(k, v);
  for (const l of languages) f.append('languages', l);
  return f;
};
const fields = (f: Record<string, string>, languages: string[] = []) => {
  const read = readApplicationForm(form(f, languages));
  assert.ok('fields' in read, JSON.stringify(read));
  return read.fields;
};
const problem = (f: Record<string, string>) => {
  const read = readApplicationForm(form(f));
  return 'problem' in read ? read.problem : null;
};

test('their Instagram from whatever they type or paste', () => {
  for (const typed of ['@ItsElmus', 'itselmus', ' instagram.com/itselmus ', 'https://www.instagram.com/itselmus/?igsh=MWx0', 'https://instagram.com/@itselmus', 'm.instagram.com/itselmus/']) {
    assert.equal(instagramHandle(typed), 'itselmus', typed);
  }
  assert.equal(instagramHandle('ana.garcia_92'), 'ana.garcia_92');
  for (const notOne of ['', '@', 'Ana García', 'https://www.tiktok.com/@itselmus', 'a'.repeat(31), null]) {
    assert.equal(instagramHandle(notOne), null, String(notOne));
  }
  assert.equal(instagramProfile('itselmus'), 'https://www.instagram.com/itselmus/');
});

test('just an Instagram is enough: it goes to Hiring as their username', () => {
  const a = fields({ instagram: 'https://www.instagram.com/ItsElmus/?igsh=abc' });
  assert.equal(a.instagram, 'itselmus');
  assert.equal(a.full_name, '@itselmus');
  assert.equal(a.email, null);
  assert.equal(a.lang, 'en');
});

test('with a name and an email too, all of it goes', () => {
  const a = fields({ instagram: '@itselmus', full_name: 'Elmus  Díaz', email: 'Elmus@Example.com', roles: 'Barista, Kitchen', available_from: '2027-01-10' });
  assert.equal(a.instagram, 'itselmus');
  assert.equal(a.full_name, 'Elmus Díaz');
  assert.equal(a.email, 'elmus@example.com');
  assert.deepEqual(a.roles, ['Barista', 'Kitchen']);
  assert.equal(a.available_from, '2027-01-10');
});

test('without an Instagram, a name and an email as before', () => {
  assert.equal(fields({ full_name: 'Ana García', email: 'ana@example.com' }).instagram, null);
  assert.equal(problem({ email: 'ana@example.com' }), 'full_name');
  assert.equal(problem({ full_name: 'Ana García' }), 'contact');
  assert.equal(problem({ full_name: 'Ana García', email: 'ana@' }), 'email');
  assert.equal(problem({ instagram: '@itselmus', consent: '' }), 'consent');
});

test('something that isn’t an Instagram is said back', () => {
  for (const typed of ['Ana García', 'https://www.tiktok.com/@ana']) {
    assert.equal(problem({ instagram: typed, full_name: 'Ana', email: 'ana@example.com' }), 'instagram', typed);
  }
});

test('an agent from before Instagram alone was enough never turns them away for an email', () => {
  assert.equal(theirsToFix('email', false), false);
  assert.equal(theirsToFix('contact', false), false);
  assert.equal(theirsToFix('email', true), true);
  assert.equal(theirsToFix('instagram', false), true);
  assert.equal(theirsToFix('job_closed', false), true);
  assert.equal(theirsToFix('server_error', true), false);
  assert.equal(theirsToFix(undefined, true), false);
});

test('the languages they speak: the common ones by their English name, any other as typed', () => {
  assert.deepEqual(fields({ instagram: '@itselmus' }, ['Spanish', 'English', ' Catalan ', 'inglés', 'catalan']).languages, ['Spanish', 'English', 'Catalan']);
  assert.deepEqual(fields({ instagram: '@itselmus' }).languages, []);
  assert.deepEqual(cleanLanguages(['Español', 'NEERLANDÉS', 'Árabe']), ['Spanish', 'Dutch', 'Arabic']);
  assert.equal(cleanLanguages(Array.from({ length: 20 }, (_, i) => `L${i}`)).length, 12);
  assert.equal(languageLabel('Dutch', 'es'), 'Neerlandés');
  assert.equal(languageLabel('Catalan', 'es'), 'Catalan');
});
