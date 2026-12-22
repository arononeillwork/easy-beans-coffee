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
 * photography fills in where Square has none, and always for a made drink:
 * Square's photos of those are the sit-in mugs, and the menu is takeaway only.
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
        image('IMG-CROISSANT', `${CDN}/croissant.png`),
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
          id: 'SQ-CROISSANT',
          itemData: { name: 'Croissant', imageIds: ['IMG-CROISSANT'], variations: [variation('cr', 'Regular', 270)] },
        } as Square.CatalogObject,
        {
          type: 'ITEM',
          id: 'SQ-ALMOND',
          itemData: { name: 'Almond Croissant', variations: [variation('al', 'Regular', 350)] },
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

test('a made drink shows the café’s own takeaway cup, never Square’s sit-in mug', () => {
  const { book: listed } = applyAgentMenu(book(), menu([entry('Latte', { square_id: 'SQ-LATTE' })]));
  const item = indexPriceBook(listed).get('latte');
  const latte = boardDrinks(listed).find((d) => d.square === 'Latte')!;
  // Square has a photo for both, and neither is used.
  assert.ok(item?.photo);
  const shown = (temp: 'hot' | 'iced') => photoFor(latte, item, { ...initialChoice(latte, item), temp });
  assert.equal(shown('hot'), '/media/drinks/latte/hot-takeaway.webp');
  assert.equal(shown('iced'), '/media/drinks/latte/iced-takeaway.webp');
});

test('anything else shows Square’s photo through the optimizer, and ours only where Square has none', () => {
  const { book: listed } = applyAgentMenu(
    book(),
    menu([entry('Croissant', { square_id: 'SQ-CROISSANT' }), entry('Almond Croissant', { square_id: 'SQ-ALMOND' })]),
  );
  const items = indexPriceBook(listed);
  const shown = (square: string) => {
    const drink = boardDrinks(listed).find((d) => d.square === square)!;
    const item = items.get(square.toLowerCase());
    return photoFor(drink, item, initialChoice(drink, item));
  };
  assert.equal(shown('Croissant'), optimized(`${CDN}/croissant.png`, STAGE_WIDTH));
  const own = shown('Almond Croissant');
  assert.ok(own?.startsWith('/media/drinks/'), `expected the site's own photo, got ${own}`);
});
