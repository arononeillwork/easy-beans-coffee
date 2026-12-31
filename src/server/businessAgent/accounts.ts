import 'server-only';
import type { AccountClub } from '@/features/account/types';
import { agentKey, agentSiteUrl } from './newsletter';

/**
 * The signed-in person's coffee club from the Business Agent: their pass (this
 * week's coffee and their member code, for the barcode) or how to join, and the
 * link to Square's checkout that joins them. The contract lives in the
 * business-agent repo, docs/WEBSITE.md → "Accounts & rewards" → "The coffee
 * club".
 *
 * Server to server only, with the website key (the newsletter's), and the email
 * only ever in the body. The site's sign-in has checked the address already
 * (Supabase lets a session start only once it's confirmed), so it says so with
 * `email_verified: true`. The account page must never fail because the agent
 * is down, and nothing here throws.
 *
 * A member must still get their barcode when the agent has a bad minute, so a
 * read that fails for a passing reason (no answer in time, a 5xx, a 429) is
 * asked once more, and a read that still fails is told apart from "no club":
 * {@link readClub} says `unavailable`, and the account page then keeps showing
 * the pass it last read (ClubCard) rather than nothing.
 */

const TIMEOUT_MS = 6000;
/** Before the one second try of a read that failed for a passing reason. */
const RETRY_AFTER_MS = 400;
/** Joining waits longer: the agent has Square make the checkout while the person waits. */
const JOIN_TIMEOUT_MS = 10_000;

type Outcome = 'off' | 'no_key' | `http_${number}` | 'unreachable';
/**
 * `error`: the agent's own word for why it said no ("already_a_member"), when it gave one; `payUrl`: the page it gave
 * to pay a declined month ("payment_failed"), when it's Square's over https.
 */
type Result<T> = { ok: true; body: T } | { ok: false; outcome: Outcome; error?: string; payUrl?: string | null };

/** A failure worth asking again for: the agent didn't answer, or said it couldn't just now. */
const passing = (outcome: Outcome) =>
  outcome === 'unreachable' || outcome === 'http_429' || (outcome.startsWith('http_5') && outcome.length === 8);

/** A read, asked once more when it fails for a passing reason. Never for joining: that makes a checkout. */
async function read<T>(path: 'account/summary' | 'account/sync', body: Record<string, unknown>): Promise<Result<T>> {
  const first = await post<T>(path, body);
  if (first.ok || !passing(first.outcome)) return first;
  await new Promise((done) => setTimeout(done, RETRY_AFTER_MS));
  return post<T>(path, body);
}

async function post<T>(
  path: 'account/summary' | 'account/sync' | 'account/club/join' | 'account/club/cancel',
  body: Record<string, unknown>,
  timeoutMs = TIMEOUT_MS,
): Promise<Result<T>> {
  const base = agentSiteUrl();
  if (!base) return { ok: false, outcome: 'off' };
  const key = agentKey();
  if (!key) return { ok: false, outcome: 'no_key' };
  try {
    const response = await fetch(`${base}/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const answer = (await response.json().catch(() => null)) as { error?: unknown; pay_url?: unknown } | null;
      const error = typeof answer?.error === 'string' ? answer.error : undefined;
      const payUrl = typeof answer?.pay_url === 'string' && answer.pay_url.startsWith('https://') ? answer.pay_url : null;
      return { ok: false, outcome: `http_${response.status}`, error, payUrl };
    }
    return { ok: true, body: (await response.json()) as T };
  } catch {
    return { ok: false, outcome: 'unreachable' };
  }
}

/** What happened, never who: no address in the logs. "off" (a laptop, a test run) says nothing. */
function report(outcome: Outcome, what: 'read' | 'join' | 'cancel' = 'read') {
  if (outcome === 'off') return;
  // 404: the café hasn't turned on accounts on its website in the agent (Website & SEO).
  if (outcome === 'no_key' || outcome === 'http_404') console.warn('Business Agent coffee club unavailable', { outcome });
  else console.error(`Business Agent coffee club ${what} failed`, { outcome });
}

interface Summary {
  customer: { id: string } | null;
  club?: AccountClub;
}

export interface ClubPerson {
  email: string;
  squareCustomerId: string | null;
  name?: string | null;
}

/**
 * `ok`: the agent answered, and `club` is theirs (null: the café has no club, or accounts are switched off there).
 * `unavailable`: the agent couldn't be asked just now, so nothing is known: whatever was read last still stands.
 */
export type ClubRead = { state: 'ok'; club: AccountClub | null } | { state: 'unavailable' };

/**
 * Their club, read from the agent. Someone the agent doesn't know yet is added
 * to its customers first (sync, with their Square customer when the site knows
 * it), as on their first sign-in.
 */
export async function readClub(person: ClubPerson): Promise<ClubRead> {
  const who = { email: person.email.trim().toLowerCase(), email_verified: true };
  let summary = await read<Summary>('account/summary', who);
  if (summary.ok && !summary.body.customer) {
    const synced = await read('account/sync', {
      ...who,
      ...(person.name?.trim() ? { name: person.name.trim() } : {}),
      ...(person.squareCustomerId ? { square_customer_id: person.squareCustomerId } : {}),
    });
    if (!synced.ok) return failedRead(synced.outcome);
    summary = await read<Summary>('account/summary', who);
  }
  if (!summary.ok) return failedRead(summary.outcome);
  return { state: 'ok', club: summary.body.club ?? null };
}

/** Off, no key, or a clear no (404: accounts aren't on in the agent): no club. Anything else: couldn't be asked. */
function failedRead(outcome: Outcome): ClubRead {
  report(outcome);
  const settled = outcome === 'off' || outcome === 'no_key' || (outcome.startsWith('http_4') && outcome !== 'http_429');
  return settled ? { state: 'ok', club: null } : { state: 'unavailable' };
}

/** Their club, or null: no club at the café, or the agent off or unreachable. */
export async function clubFor(person: ClubPerson): Promise<AccountClub | null> {
  const result = await readClub(person);
  return result.state === 'ok' ? result.club : null;
}

/**
 * Whether the agent's account API answers, for the uptime check (/api/health/club): its summary for an address
 * that is nobody's, which reads its settings, the key and its database, and adds no one. Asked once, no second try,
 * so the check sees what a member's first read sees.
 */
export async function clubApiHealth(): Promise<{ ok: boolean; outcome: 'ok' | Outcome; ms: number }> {
  const started = Date.now();
  const result = await post<Summary>('account/summary', { email: 'uptime-check@easybeanscoffee.com', email_verified: true });
  return { ok: result.ok, outcome: result.ok ? 'ok' : result.outcome, ms: Date.now() - started };
}

export type JoinClubResult =
  | { url: string }
  | { error: 'already_a_member' | 'not_taking_members' | 'unavailable' }
  /** Signed up already, the first payment declined: Square's page to pay it, rather than a second sign-up. */
  | { error: 'payment_failed'; pay_url: string | null };

/**
 * Square's checkout page for this person to join the club: their email filled
 * in, returning to `redirectUrl` (https, on the café's own website) once paid.
 * The agent gives the same person and redirect the same link for a week. Never
 * throws: anything but a link or a clear no is "unavailable".
 */
export async function joinClub(email: string, redirectUrl: string): Promise<JoinClubResult> {
  const result = await post<{ url?: unknown } | null>(
    'account/club/join',
    { email: email.trim().toLowerCase(), email_verified: true, redirect_url: redirectUrl },
    JOIN_TIMEOUT_MS,
  );
  if (result.ok) {
    const url = result.body?.url;
    if (typeof url === 'string' && url.startsWith('https://')) return { url };
    console.error('Business Agent coffee club join failed', { outcome: 'no_link' });
    return { error: 'unavailable' };
  }
  if (result.outcome === 'http_409' && (result.error === 'already_a_member' || result.error === 'not_taking_members')) {
    return { error: result.error };
  }
  if (result.outcome === 'http_409' && result.error === 'payment_failed') return { error: 'payment_failed', pay_url: result.payUrl ?? null };
  report(result.outcome, 'join');
  return { error: 'unavailable' };
}

export type CancelClubResult = { cancelled: true; ends_on: string | null } | { error: 'not_a_member' | 'unavailable' };

/**
 * Cancels this person's membership: the agent has Square stop charging at the
 * end of the month already billed, and marks them cancelled. `ends_on`: the
 * last day their coffees count. Never throws, and never says cancelled unless
 * the agent did; asking again after "unavailable" is safe.
 */
export async function cancelClub(email: string): Promise<CancelClubResult> {
  const result = await post<{ cancelled?: unknown; ends_on?: unknown } | null>(
    'account/club/cancel',
    { email: email.trim().toLowerCase(), email_verified: true },
    // As long as joining: the agent asks Square while the person waits.
    JOIN_TIMEOUT_MS,
  );
  if (result.ok) {
    if (result.body?.cancelled === true) {
      return { cancelled: true, ends_on: typeof result.body.ends_on === 'string' ? result.body.ends_on : null };
    }
    console.error('Business Agent coffee club cancel failed', { outcome: 'not_confirmed' });
    return { error: 'unavailable' };
  }
  if (result.outcome === 'http_409' && result.error === 'not_a_member') return { error: 'not_a_member' };
  report(result.outcome, 'cancel');
  return { error: 'unavailable' };
}

/**
 * Whether this person's account may be deleted. Not with a membership that isn't cancelled: Square would go on
 * charging someone who can no longer sign in to stop it. One that's cancelled and running out is no obstacle.
 * A sign-up whose first payment never went through isn't a membership, but Square would keep trying the card, so
 * it's cancelled here. When the agent can't say, the answer is "unavailable", never yes. Asks without adding
 * someone the agent doesn't know: they're leaving.
 */
export async function clubAllowsDeletion(email: string): Promise<'yes' | 'active_membership' | 'unavailable'> {
  const summary = await read<Summary>('account/summary', { email: email.trim().toLowerCase(), email_verified: true });
  if (!summary.ok) {
    // No agent here, or no accounts on it: no membership could be cancelled or found.
    if (summary.outcome === 'off' || summary.outcome === 'no_key' || summary.outcome === 'http_404') return 'yes';
    report(summary.outcome);
    return 'unavailable';
  }
  const club = summary.body.club;
  if (club?.pass) return club.pass.ends_on ? 'yes' : 'active_membership';
  if (club?.payment_failed) {
    const result = await cancelClub(email);
    return 'error' in result && result.error === 'unavailable' ? 'unavailable' : 'yes';
  }
  return 'yes';
}
