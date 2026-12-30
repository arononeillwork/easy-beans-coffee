import 'server-only';
import { unstable_cache } from 'next/cache';

/**
 * A cached read of someone else's API (the Business Agent's feeds, Square's
 * catalog, Instagram, the token store) that always ends: answered, or given up
 * on after `timeoutMs`.
 *
 * Why not `fetch(url, { next: { revalidate }, signal })`: when its cached
 * answer has gone stale, Next refreshes it with the signal taken off ("don't
 * pass through signal when revalidating", next/dist/server/lib/patch-fetch.js).
 * An upstream that accepts the connection and never answers then holds the
 * page being regenerated until Vercel kills it at 300 seconds, on every page
 * that reads it, for as long as the upstream is stuck. That is what happened
 * on 22 December 2026 while the Business Agent's database was down.
 *
 * So the caching and the request are split. Next keeps the answer
 * (`unstable_cache`, for `revalidateSeconds`, shared like its fetch cache and
 * still fine in a prerendered page); the request under it is uncached, and an
 * uncached request keeps its signal. Only a 200 is kept, as with fetch: any
 * other status, a timeout or a dropped connection throws, nothing is stored,
 * and the caller falls back as it always has.
 */

export interface TimedFetchOptions {
  headers?: Record<string, string>;
  /** How long Next keeps a good answer. */
  revalidateSeconds: number;
  /** Headers and body both: the whole answer has to be in by then. */
  timeoutMs: number;
}

/** The upstream answered, but not with a 200. */
export class UpstreamStatusError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
    this.name = 'UpstreamStatusError';
  }
}

/** The request itself, uncached: the body of a 200 within `timeoutMs`, or a throw. */
export async function fetchTextWithin(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<string> {
  const response = await fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    // Let go of the connection rather than leave an unread body open.
    await response.body?.cancel().catch(() => undefined);
    throw new UpstreamStatusError(response.status);
  }
  return response.text();
}

/**
 * The body of `url`, from Next's cache while it's fresh. Throws
 * {@link UpstreamStatusError} for a status that isn't 200, and whatever fetch
 * throws for a timeout or a connection that failed.
 */
export async function timedCachedText(url: string, options: TimedFetchOptions): Promise<string> {
  const read = () => fetchTextWithin(url, options.timeoutMs, options.headers);
  // Outside Next (the unit tests, a script) there is no cache to keep it in.
  if (!process.env.NEXT_RUNTIME) return read();
  // Keyed by the address alone: the headers are credentials, the same for every read of it.
  return unstable_cache(read, ['timed-fetch', url], { revalidate: options.revalidateSeconds })();
}

/** {@link timedCachedText}, parsed. Throws too when the body isn't JSON. */
export async function timedCachedJson(url: string, options: TimedFetchOptions): Promise<unknown> {
  return JSON.parse(await timedCachedText(url, options)) as unknown;
}
