'use client';

import { useEffect, useState } from 'react';
import { getSupabaseAuth } from '@/shared/lib/supabaseAuthClient';
import type { AccountClub } from '@/features/account/types';

/** Remembered for the tab, so "My club" doesn't flash back to "Join the club" on every page load. */
const KEY = 'eb-club-member';

/**
 * Whether the signed-in customer is in the coffee club (holds a pass, whatever
 * its standing). The site's pages are prerendered, so this is asked from the
 * browser: nobody signed in, no request at all; signed in, one read of
 * `/api/account/club`, again on sign-in and cleared on sign-out. `enabled`
 * false (the café has no club) asks nothing.
 */
export function useClubMember(enabled: boolean): boolean {
  const [member, setMember] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const supabase = getSupabaseAuth();
    if (!supabase) return;

    let cancelled = false;
    const remember = (value: boolean) => {
      if (cancelled) return;
      setMember(value);
      try {
        if (value) sessionStorage.setItem(KEY, '1');
        else sessionStorage.removeItem(KEY);
      } catch {
        // Storage blocked: it just isn't remembered.
      }
    };

    try {
      if (sessionStorage.getItem(KEY) === '1') setMember(true);
    } catch {
      // As above.
    }

    const check = async () => {
      try {
        const res = await fetch('/api/account/club');
        if (!res.ok) return remember(false);
        const body = (await res.json()) as { club: AccountClub | null };
        remember(Boolean(body.club?.pass));
      } catch {
        // The agent unreachable: keep what we had.
      }
    };

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) return remember(false);
      // Not awaited inside the callback: Supabase holds its auth lock until it returns.
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') setTimeout(() => void check(), 0);
    });

    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [enabled]);

  return member;
}
