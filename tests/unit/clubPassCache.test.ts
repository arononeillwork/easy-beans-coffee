import test from 'node:test';
import assert from 'node:assert/strict';
import { forgetClubPass, keepClubPass, keptClubPass } from '@/features/account/clubPassCache';
import type { AccountClub } from '@/features/account/types';

/**
 * The member's pass kept in the browser (src/features/account/clubPassCache.ts),
 * which is what still shows their barcode while the Business Agent can't be
 * asked. What must hold: only a real pass is kept, only for the person it was
 * read for, only for a week, and a broken or refusing storage never throws.
 */

function store(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  };
}

const pass = { standing: 'active' as const, used_this_week: 0, left_this_week: 1, week_start: '2026-12-21', started_on: '2026-11-01', ends_on: null, card_code: '7Q2K9XMB' };
const member: AccountClub = { name: 'Coffee club', price: 15, currency: 'EUR', coffees_per_week: 7, join_url: null, pass };
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 22, 9);

test('a member’s pass is kept and read back, whatever the case of the email', () => {
  const s = store();
  keepClubPass('Lucia@Example.com ', member, s, NOW);
  assert.deepEqual(keptClubPass('lucia@example.com', s, NOW + DAY), member);
});

test('never someone else’s: another email reads nothing', () => {
  const s = store();
  keepClubPass('lucia@example.com', member, s, NOW);
  assert.equal(keptClubPass('ana@example.com', s, NOW), null);
  assert.equal(keptClubPass(null, s, NOW), null);
});

test('kept for a week, no longer', () => {
  const s = store();
  keepClubPass('lucia@example.com', member, s, NOW);
  assert.deepEqual(keptClubPass('lucia@example.com', s, NOW + 7 * DAY), member);
  assert.equal(keptClubPass('lucia@example.com', s, NOW + 7 * DAY + 1), null);
  assert.equal(keptClubPass('lucia@example.com', s, NOW - 1), null);
});

test('a clear "not a member", "no club", a month owed or no code yet removes what was kept', () => {
  const others: (AccountClub | null)[] = [
    null,
    { ...member, pass: null, join_url: 'https://square.link/u/x' },
    { ...member, pass: { ...pass, standing: 'payment_failed' } },
    { ...member, pass: { ...pass, card_code: null } },
  ];
  for (const next of others) {
    const s = store();
    keepClubPass('lucia@example.com', member, s, NOW);
    keepClubPass('lucia@example.com', next, s, NOW);
    assert.equal(keptClubPass('lucia@example.com', s, NOW), null);
    assert.equal(s.items.size, 0);
  }
});

test('signing out forgets it', () => {
  const s = store();
  keepClubPass('lucia@example.com', member, s, NOW);
  forgetClubPass(s);
  assert.equal(keptClubPass('lucia@example.com', s, NOW), null);
});

test('rubbish in storage, or a storage that refuses, reads nothing and never throws', () => {
  for (const raw of ['not json', '{}', '[]', '{"email":"lucia@example.com","at":"x"}', JSON.stringify({ email: 'lucia@example.com', at: NOW, club: { name: 'x', pass: null } })]) {
    assert.equal(keptClubPass('lucia@example.com', store({ 'ebc:club-pass': raw }), NOW), null);
  }
  const refusing = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('quota'); },
    removeItem: () => { throw new Error('denied'); },
  };
  assert.equal(keptClubPass('lucia@example.com', refusing, NOW), null);
  keepClubPass('lucia@example.com', member, refusing, NOW);
  forgetClubPass(refusing);
  assert.equal(keptClubPass('lucia@example.com', null, NOW), null);
});
