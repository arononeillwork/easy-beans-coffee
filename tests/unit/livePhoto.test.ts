import test from 'node:test';
import assert from 'node:assert/strict';
import type { Square } from 'square';
import { normalizeCatalog } from '@/server/square/catalog';
import { applyAgentMenu, boardDrinks, type AgentMenu, type AgentMenuItem } from '@/features/menu/agentMenu';
import { initialChoice } from '@/features/menu/compose';
import { livePhoto, optimized, photoFor, STAGE_WIDTH } from '@/features/menu/livePhoto';
import { indexPriceBook, toPriceBook } from '@/features/menu/priceBook';

/**
 * The menu's photos come with its prices: the agent's photo, Square's photo,
 * and a variation's own photo all ride in the price book, so a photo changed
 * in Square reaches the site in the same refresh as a price. The site's own
 * photography only fills in where Square has none.
 */

const LOCATION = 'LKGQR7QKGC2S0';
const CDN = 'https://items-images-production.s3.us-west-2.amazonaws.com/files';

function variation(id: string, name: string, cents: number, imageId?: string): Square.CatalogObject {
  return {
    type: 'ITEM_VARIATION',
    id,
    itemVariationData: { name, priceMoney: { amount: BigInt(cents), currency: 'EUR' }, imageIds: imageId ? [imageId] : undefined },
  } as Square.CatalogObject;
}

const image = (id: string, url: string) => ({ type: 'IMAGE', id, imageData: { url } }) as Square.CatalogObject;

function book() {
  return toPriceBook(
    normalizeCatalog(
      [
        image('IMG-LATTE', `${CDN}/latte.png`),
        image('IMG-LATTE-ICED', `${CDN}/latte-iced.png`),
        image('IMG-FW', `${CDN}/flat-white.png`),
        {
          type: 'ITEM',
          id: 'SQ-LATTE',
          itemData: {
            name: 'Latte',
            imageIds: ['IMG-LATTE'],
            variations: [variation('l-hot', 'Hot', 400), variation('l-iced', 'Iced', 500, 'IMG-LATTE-ICED')],
          },
        } as Square.CatalogObject,
        {
          type: 'ITEM',
          id: 'SQ-FW',
          itemData: { name: 'Flat White', imageIds: ['IMG-FW'], variations: [variation('fw-hot', 'Hot', 380)] },
        } as Square.CatalogObject,
        {
          type: 'ITEM',
          id: 'SQ-CAP',
          itemData: { name: 'Cappuccino', variations: [variation('c-hot', 'Hot', 350)] },
        } as Square.CatalogObject,
      ],
      LOCATION,
    ),
    '2026-11-27',
  );
}

const entry = (name: string, more: Partial<AgentMenuItem> = {}): AgentMenuItem => ({
  id: `agent-${name}`,
  name,
  description: null,
  photo_url: null,
  featured: false,
  price: null,
  price_label: null,
  variants: [],
  square_id: null,
  ...more,
});

const menu = (items: AgentMenuItem[]): AgentMenu => ({
  version: 1,
  business: { id: 1, name: 'Easy Beans Coffee', currency: 'EUR' },
  source: 'square',
  generated_at: '2026-11-27T12:00:00Z',
  sections: [{ name: 'Classics', extras: false, items }],
});

test('Square photos reach the price book, for the item and for a variation', () => {
  const latte = indexPriceBook(book()).get('latte')!;
  assert.equal(latte.photo, `${CDN}/latte.png`);
  assert.equal(latte.variations.find((v) => v.name === 'Iced')!.photo, `${CDN}/latte-iced.png`);
  assert.equal(latte.variations.find((v) => v.name === 'Hot')!.photo, undefined);
});

test('a variation’s own photo first, then the agent’s, then Square’s item photo', () => {
  const { book: listed } = applyAgentMenu(
    book(),
    menu([
      entry('Latte', { square_id: 'SQ-LATTE', photo_url: `${CDN}/agent-latte.png` }),
      entry('Flat White', { square_id: 'SQ-FW' }),
    ]),
  );
  const items = indexPriceBook(listed);
  const latte = items.get('latte')!;
  const iced = latte.variations.find((v) => v.name === 'Iced');
  const hot = latte.variations.find((v) => v.name === 'Hot');
  assert.equal(livePhoto(latte, iced), `${CDN}/latte-iced.png`);
  assert.equal(livePhoto(latte, hot), `${CDN}/agent-latte.png`);
  // The agent has no photo for it: Square's own.
  assert.equal(livePhoto(items.get('flat white'), undefined), `${CDN}/flat-white.png`);
});

test('the stage shows Square’s photo through the optimizer, and ours only where Square has none', () => {
  const { book: listed } = applyAgentMenu(
    book(),
    menu([entry('Latte', { square_id: 'SQ-LATTE' }), entry('Cappuccino', { square_id: 'SQ-CAP' })]),
  );
  const items = indexPriceBook(listed);
  const board = boardDrinks(listed);

  const latte = board.find((d) => d.square === 'Latte')!;
  const latteItem = items.get('latte');
  const hot = photoFor(latte, latteItem, { ...initialChoice(latte, latteItem), temp: 'hot' });
  const iced = photoFor(latte, latteItem, { ...initialChoice(latte, latteItem), temp: 'iced' });
  assert.equal(hot, optimized(`${CDN}/latte.png`, STAGE_WIDTH));
  assert.equal(iced, optimized(`${CDN}/latte-iced.png`, STAGE_WIDTH));

  const cappuccino = board.find((d) => d.square === 'Cappuccino')!;
  const capItem = items.get('cappuccino');
  const own = photoFor(cappuccino, capItem, initialChoice(cappuccino, capItem));
  assert.ok(own?.startsWith('/media/drinks/'), `expected the site's own photo, got ${own}`);
});
