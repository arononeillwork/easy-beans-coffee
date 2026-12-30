import type { AccountClub } from './types';

/**
 * The member's pass as it was last read, kept in this browser, so their barcode
 * still shows at the counter when the Business Agent can't be asked (it's down,
 * slow, or the phone has no signal). The member code doesn't change from week
 * to week, and the till is what says whether today's coffee has been had.
 *
 * Kept only for a member (a club with a pass), under the email it was read for,
 * and for a week: after that, or signed in as someone else, it's as if nothing
 * was kept. A clear answer from the agent always replaces it, and "not a member"
 * removes it.
 */

const KEY = 'ebc:club-pass';
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The browser's storage, or null where there is none (the server, private modes that refuse it). */
function browserStore(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** After a clear answer: a member's pass is kept, anything else (no club, not a member, a month owed) removes it. */
export function keepClubPass(email: string | null, club: AccountClub | null, store = browserStore(), now = Date.now()) {
  if (!store) return;
  try {
    if (email && club?.pass?.card_code && club.pass.standing !== 'payment_failed') {
      store.setItem(KEY, JSON.stringify({ email: email.trim().toLowerCase(), at: now, club }));
    } else {
      store.removeItem(KEY);
    }
  } catch {
    // Storage full or refused: the pass simply isn't kept.
  }
}

/** The pass kept for this person, or null: none, someone else's, older than a week, or not a pass at all. */
export function keptClubPass(email: string | null, store = browserStore(), now = Date.now()): AccountClub | null {
  if (!store || !email) return null;
  try {
    const kept = JSON.parse(store.getItem(KEY) ?? 'null') as { email?: unknown; at?: unknown; club?: AccountClub } | null;
    if (!kept || typeof kept.email !== 'string' || typeof kept.at !== 'number') return null;
    if (!same(kept.email, email) || now - kept.at > KEEP_MS || now < kept.at) return null;
    const club = kept.club;
    if (!club || typeof club.name !== 'string' || typeof club.pass?.card_code !== 'string') return null;
    return club;
  } catch {
    return null;
  }
}

/** On sign-out and account deletion: nothing of theirs stays in the browser. */
export function forgetClubPass(store = browserStore()) {
  try {
    store?.removeItem(KEY);
  } catch {
    // Nothing to forget.
  }
}
