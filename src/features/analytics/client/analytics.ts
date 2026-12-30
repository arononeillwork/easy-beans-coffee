'use client';

import { basket, cleanLocation, isOwnDetour, type GaItem } from '../events';

/**
 * Google Analytics, loaded only once a visitor has said yes (Spain and the EU
 * require asking first). Until then, or with none connected in the Business
 * Agent, nothing is loaded or stored and {@link track} does nothing.
 */

const CONSENT_KEY = 'ebc:analytics-consent';
/** Ask again after a year, as the Spanish data protection agency advises (24 months at most). */
const CONSENT_MS = 365 * 86_400_000;
const PENDING_KEY = 'ebc:analytics-checkout';
/** A checkout not paid within a day isn't one any more. */
const PENDING_MS = 86_400_000;
export const CONSENT_EVENT = 'ebc:analytics-consent';
export const ASK_EVENT = 'ebc:analytics-ask';

export type Consent = 'yes' | 'no';

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

let measurementId: string | null = null;
let current = '';
let loaded = false;
/** What happened between the page opening and the measurement ID arriving, for a visitor who already said yes. */
let waiting: [event: string, params: Record<string, unknown>][] = [];

const read = <T,>(key: string): T | null => {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked: they're asked again next time, and that's all.
  }
};

export function getConsent(): Consent | null {
  const kept = read<{ answer: Consent; at: number }>(CONSENT_KEY);
  return kept && (kept.answer === 'yes' || kept.answer === 'no') && Date.now() - kept.at < CONSENT_MS ? kept.answer : null;
}

export function setConsent(answer: Consent): void {
  write(CONSENT_KEY, { answer, at: Date.now() });
  if (answer === 'no') forget();
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: answer }));
}

/** Google's own way in: it reads `arguments` objects from the data layer, not arrays. */
function gtag(..._args: unknown[]): void {
  window.dataLayer = window.dataLayer ?? [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

/** Said no after a yes: stop, and clear what Google Analytics stored. */
function forget(): void {
  write(PENDING_KEY, null);
  waiting = [];
  if (measurementId) {
    (window as unknown as Record<string, unknown>)[`ga-disable-${measurementId}`] = true;
    measurementId = null;
  }
  const domain = window.location.hostname.replace(/^www\./, '');
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const where of ['', `; domain=.${domain}`]) document.cookie = `${name}=; max-age=0; path=/${where}`;
  }
}

/**
 * Loads Google Analytics and counts the page they came in on, `landing`: the
 * one with the link's utm_… on it, wherever they were when they said yes.
 */
export function start(id: string, landing: { href: string; referrer: string }): void {
  if (measurementId) return;
  measurementId = id;
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = false;
  current = cleanLocation(landing.href);
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date());
  gtag('config', id, {
    send_page_view: false,
    page_location: current,
    allow_google_signals: false,
    ...(isOwnDetour(landing.referrer) ? { ignore_referrer: true, page_referrer: '' } : {}),
  });
  gtag('event', 'page_view', { page_location: current });
  for (const [event, params] of waiting.splice(0)) track(event, params);
  if (loaded) return;
  loaded = true;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Moved to another page of the site, without a page load. */
export function pageView(href: string): void {
  const next = cleanLocation(href);
  if (!measurementId || next === current) return;
  // Google adds the time spent so far to the next event it's sent: this one, so it counts for the page they were on.
  track('page_leave');
  current = next;
  gtag('config', measurementId, { update: true, send_page_view: false, page_location: current });
  gtag('event', 'page_view', { page_location: current });
}

export function track(event: string, params: Record<string, unknown> = {}): void {
  if (measurementId) gtag('event', event, { page_location: current, ...params });
  else if (waiting.length < 50 && getConsent() === 'yes') waiting.push([event, params]);
}

/** On the way to Square: kept so the purchase can be counted when they're back, paid. */
export function trackCheckout(kind: 'order' | 'club', items: GaItem[], currency = 'EUR'): void {
  if (getConsent() !== 'yes') return;
  track('begin_checkout', basket(items, currency));
  write(PENDING_KEY, { kind, items, currency, id: crypto.randomUUID(), at: Date.now() });
}

/**
 * Back from Square and paid: counted once, and only for the checkout this
 * browser went to. `paid` is what the order says it came to, and its number.
 */
export function trackPurchase(kind: 'order' | 'club', paid?: { cents: number; id: string | null }): void {
  const pending = read<{ kind: string; items: GaItem[]; currency: string; id: string; at: number }>(PENDING_KEY);
  if (getConsent() !== 'yes' || !pending || pending.kind !== kind || Date.now() - pending.at > PENDING_MS) return;
  write(PENDING_KEY, null);
  track('purchase', {
    ...basket(pending.items, pending.currency),
    ...(paid ? { value: paid.cents / 100 } : {}),
    transaction_id: paid?.id ?? pending.id,
  });
}
