/**
 * The menu's photos come from where its prices come from.
 *
 * The Business Agent's menu feed carries each item's Square photo next to its
 * price, and the Square snapshot carries the same photo (plus any photo a
 * single variation has, such as an "Iced" shot). Both ride in the price book,
 * so a photo changed in Square reaches the site in the same refresh as a price
 * changed there: the agent's feed within five minutes, Square's snapshot
 * within fifteen. Nothing to redeploy, and the photo can never lag the price.
 *
 * Except for made drinks: Square's photos of the coffees and smoothies are the
 * café's sit-in mugs, and the menu only ever shows a takeaway cup or a can, so
 * a drink with a temperature shows the site's own takeaway/can shot whenever
 * there is one (./drinkArt `vesselArt`). For everything else, and a made drink
 * with no such shot:
 *
 * Which photo, most specific first:
 * 1. Square's photo for the variation being shown ("Iced", "Fanta").
 * 2. The agent's photo for the item.
 * 3. Square's photo for the item (the agent not reached).
 * Only when none of those exists does the board fall back to the photography
 * that ships with the site (./drinkArt), and then to the "photo soon" plate.
 *
 * Plain data, no server imports: the studio runs this in the browser too.
 */

import { variationFor } from './compose';
import { artFolderFor, hasArt, resolveArt, vesselArt } from './drinkArt';
import type { PricedItem, PricedVariation } from './priceBook';
import type { Drink, DrinkChoice } from './types';

/** Square's photo for this item (and variation), or null when Square has none. */
export function livePhoto(item: PricedItem | undefined, variation?: PricedVariation): string | null {
  return variation?.photo ?? item?.listing?.photo ?? item?.photo ?? null;
}

/**
 * Widths the photos are asked for. Square keeps the originals as uploaded (up
 * to 6 MB PNGs), so every one goes through Next's image optimizer at the size
 * it is shown. Both values are in Next's default size lists, which the
 * optimizer insists on.
 */
export const STAGE_WIDTH = 828;
export const THUMB_WIDTH = 256;

/**
 * The address a menu photo is shown from: /api/menu/photo, which serves Next's
 * optimized copy with the device-cache time the owner chose in the Business
 * Agent (see {@link DEFAULT_PHOTO_CACHE_SECONDS}).
 */
export function optimized(url: string, width: number): string {
  return `/api/menu/photo?src=${encodeURIComponent(url)}&w=${width}`;
}

/**
 * How long a customer's phone or browser keeps a menu photo it has downloaded
 * before asking for it again, until the owner chooses otherwise in the
 * Business Agent (its feed's `website.photo_cache_seconds`). A photo replaced
 * in Square gets a new address, so it shows at once whatever is chosen.
 */
export const DEFAULT_PHOTO_CACHE_SECONDS = 30 * 24 * 60 * 60;

/** Hosts a menu photo may come from (Square's image stores). */
export function isMenuPhotoHost(url: URL): boolean {
  return (
    url.protocol === 'https:' &&
    (url.hostname === 'items-images-production.s3.us-west-2.amazonaws.com' ||
      url.hostname === 'items-images-sandbox.s3.us-west-2.amazonaws.com' ||
      url.hostname.endsWith('.squarecdn.com'))
  );
}

/**
 * Whether a resolved photo is one of Square's (served through
 * /api/menu/photo) rather than one of the site's own cut-outs. Square's are
 * whole photographs, so a thumbnail fills its tile with them instead of
 * shrinking them inside it.
 */
export function isLivePhoto(src: string | null): boolean {
  return src !== null && src.startsWith('/api/menu/photo');
}

/**
 * The photo to show for a drink as configured.
 *
 * A made drink (one with a temperature) shows the café's own takeaway-cup or
 * can shot first, because Square's photos of those are the sit-in mugs and the
 * menu is takeaway only. Everything else, and any made drink with no such
 * shot, shows Square's photo, then the site's own nearest frame.
 */
export function photoFor(
  drink: Drink,
  item: PricedItem | undefined,
  choice: DrinkChoice,
  width: number = STAGE_WIDTH,
): string | null {
  const vessel = vesselArt(drink, choice);
  if (vessel) return vessel;
  const variation = item ? variationFor(drink, item, choice) : undefined;

  // A pick photographed per flavour (the parfait's strawberry and mango) whose
  // own flavour has no photo yet: the item's photo is one of its siblings', so
  // showing it would picture the wrong flavour. Its own shot, or "photo soon".
  if (
    drink.variations.by === 'pick' &&
    variation &&
    !variation.photo &&
    item?.variations.some((sibling) => sibling.photo)
  ) {
    const pick = drink.variations.picks.find((entry) => entry.id === choice.pickId);
    const folder = pick ? (pick.art ?? pick.id) : null;
    return folder && hasArt(folder) ? resolveArt(folder, choice.temp, choice.serve) : null;
  }

  const live = livePhoto(item, variation);
  if (live) return optimized(live, width);
  return resolveArt(artFolderFor(drink, choice), choice.temp, choice.serve);
}

/** Every Square photo a drink can switch to, so Hot/Iced never shows a blank beat. */
export function livePhotosToPreload(item: PricedItem | undefined): string[] {
  if (!item) return [];
  const urls = new Set<string>();
  for (const variation of item.variations) {
    const live = livePhoto(item, variation);
    if (live) urls.add(optimized(live, STAGE_WIDTH));
  }
  return [...urls];
}
