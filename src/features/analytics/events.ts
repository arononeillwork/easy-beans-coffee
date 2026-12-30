import type { CartLine } from '@/features/order/types';

/**
 * What the site tells Google Analytics, as plain data (no browser needed). The
 * Business Agent's Analytics page reads it back; the contract is
 * docs/WEBSITE.md → "Google Analytics" in the business-agent repo.
 */

/** A product as Google Analytics wants it; the price in euros. */
export interface GaItem {
  item_id: string;
  item_name: string;
  item_variant?: string;
  item_category?: string;
  price: number;
  quantity: number;
}

/** The agent's feed, checked: the measurement ID, or null when it isn't one. */
export function parseMeasurementId(raw: unknown): string | null {
  const id = raw && typeof raw === 'object' ? (raw as { version?: unknown; measurement_id?: unknown }) : null;
  return id?.version === 1 && typeof id.measurement_id === 'string' && /^G-[A-Z0-9]{4,20}$/.test(id.measurement_id) ? id.measurement_id : null;
}

/** What may stay in an address: which link brought them. Everything else is dropped. */
const KEPT = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id', 'gclid', 'gbraid', 'wbraid', 'src'];

/**
 * An address safe to send: an order's private link (its token is the only key
 * to the order) and anything personal in the query never leave the site.
 */
export function cleanLocation(href: string): string {
  const url = new URL(href);
  const path = url.pathname.replace(/(\/order\/status)\/.*$/, '$1');
  const query = new URLSearchParams();
  for (const key of KEPT) {
    const value = url.searchParams.get(key);
    if (value && !value.includes('@')) query.set(key, value);
  }
  const search = query.toString();
  return `${url.origin}${path}${search ? `?${search}` : ''}`;
}

/** Pages whose buttons can say something private: a person's own account and orders. */
export const isPrivatePage = (pathname: string) => /^\/(es|en)\/(account|order\/(status|confirmation))(\/|$)/.test(pathname);

/** Coming back from paying (Square) or signing in: still the visit that began before, not a new one from there. */
export function isOwnDetour(referrer: string): boolean {
  try {
    const host = new URL(referrer).hostname;
    return /(^|\.)(squareup\.com|square\.site|square\.link|squareupsandbox\.com|supabase\.co)$/.test(host) || host === 'accounts.google.com' || host === 'appleid.apple.com';
  } catch {
    return false;
  }
}

/** A contact link by what it is, never the number or address in it. */
export function contactKind(href: string): string | null {
  if (/^mailto:/i.test(href)) return 'Email';
  if (/^tel:/i.test(href)) return 'Phone';
  if (/^https?:\/\/(wa\.me|(api|www)\.whatsapp\.com)\//i.test(href)) return 'WhatsApp';
  return null;
}

/** What a button or link says, short; null when it says nothing, or could name a person. */
export function clickLabel(text: string | null | undefined): string | null {
  const label = (text ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return label && !label.includes('@') ? label : null;
}

export const euros = (cents: number) => Math.round(cents) / 100;

export function lineItem(line: Pick<CartLine, 'itemId' | 'itemName' | 'variationName' | 'unitPriceCents' | 'kind'>, quantity: number): GaItem {
  return {
    item_id: line.itemId,
    item_name: line.itemName,
    item_variant: line.variationName || undefined,
    item_category: line.kind ?? 'drink',
    price: euros(line.unitPriceCents),
    quantity,
  };
}

/** The coffee club is sold like any other product: one month of it. */
export function clubItem(club: { name: string; price: number }): GaItem {
  return { item_id: 'coffee-club', item_name: club.name, item_category: 'membership', price: club.price, quantity: 1 };
}

/** The event's money and products. */
export function basket(items: GaItem[], currency = 'EUR') {
  const cents = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  return { currency, value: euros(cents), items };
}
