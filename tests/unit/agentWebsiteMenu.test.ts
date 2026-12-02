import test from 'node:test';
import assert from 'node:assert/strict';
import { forWebsite, MAX_PHOTO_CACHE_SECONDS, parseAgentMenu } from '@/features/menu/agentMenu';

/**
 * What goes on the website is chosen in the Business Agent (Website & SEO →
 * Menu) and arrives in its menu feed. What must never break:
 *   - an item marked off the website leaves the website's menu, and only it
 *   - an agent that doesn't send the flag yet: everything shows, as before
 *   - the extras (Square's modifier lists) are never filtered
 *   - the photo cache time is taken from the feed, sane or not at all
 */

const feed = (more: Record<string, unknown> = {}, items: Array<Record<string, unknown>> = []) => ({
  version: 1,
  business: { id: 1, name: 'Easy Beans Coffee', currency: 'EUR' },
  source: 'square',
  generated_at: '2026-12-02T12:00:00Z',
  sections: [
    { name: 'Classics', extras: false, items },
    { name: 'Extras', extras: true, items: [{ name: 'Milk', on_website: false }] },
  ],
  ...more,
});

const names = (menu: ReturnType<typeof parseAgentMenu>) => menu!.sections.flatMap((s) => s.items.map((i) => i.name));

test('an item the owner left off the website leaves the website’s menu', () => {
  const menu = parseAgentMenu(feed({}, [{ name: 'Latte', on_website: true }, { name: 'Santa Roaster', on_website: false }, { name: 'Flat White' }]));
  assert.deepEqual(names(forWebsite(menu)), ['Latte', 'Flat White', 'Milk']);
  // The whole menu (the in-café screens) keeps it.
  assert.deepEqual(names(menu), ['Latte', 'Santa Roaster', 'Flat White', 'Milk']);
});

test('an agent that sends no website choices shows everything', () => {
  const menu = parseAgentMenu(feed({}, [{ name: 'Latte' }, { name: 'Santa Roaster' }]));
  assert.deepEqual(names(forWebsite(menu)), ['Latte', 'Santa Roaster', 'Milk']);
  assert.equal(menu!.website?.photo_cache_seconds, undefined);
  assert.equal(forWebsite(null), null);
});

test('the photo cache time comes from the feed, within a year', () => {
  assert.equal(parseAgentMenu(feed({ website: { photo_cache_seconds: 86400 } }))!.website?.photo_cache_seconds, 86400);
  assert.equal(parseAgentMenu(feed({ website: { photo_cache_seconds: 0 } }))!.website?.photo_cache_seconds, 0);
  assert.equal(parseAgentMenu(feed({ website: { photo_cache_seconds: 10 * MAX_PHOTO_CACHE_SECONDS } }))!.website?.photo_cache_seconds, MAX_PHOTO_CACHE_SECONDS);
  assert.equal(parseAgentMenu(feed({ website: { photo_cache_seconds: -5 } }))!.website?.photo_cache_seconds, null);
  assert.equal(parseAgentMenu(feed({ website: { photo_cache_seconds: 'week' } }))!.website?.photo_cache_seconds, null);
});
