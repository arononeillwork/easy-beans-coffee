import { NextResponse } from 'next/server';
import { isAccountAuthConfigured } from '@/server/env';
import { getAuthUser } from '@/server/auth/supabaseSession';
import { cancelClub } from '@/server/businessAgent/accounts';

export const dynamic = 'force-dynamic';

/**
 * Cancels the signed-in customer's own coffee club membership, found by their
 * sign-in email (nothing in the request says whose). Square stops charging at
 * the end of the month already billed. `{ cancelled: true, ends_on }`, or
 * `{ error }`: not a member, or it couldn't be cancelled just now.
 */
export async function POST() {
  if (!isAccountAuthConfigured()) {
    return NextResponse.json({ error: 'accounts_unavailable' }, { status: 503 });
  }

  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: 'not_signed_in' }, { status: 401 });
  }

  const result = await cancelClub(user.email);
  const status = 'cancelled' in result ? 200 : result.error === 'not_a_member' ? 409 : 503;
  return NextResponse.json(result, { status, headers: { 'Cache-Control': 'no-store' } });
}
