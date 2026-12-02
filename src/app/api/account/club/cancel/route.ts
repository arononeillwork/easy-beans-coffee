import { NextResponse } from 'next/server';
import { isAccountAuthConfigured } from '@/server/env';
import { getAuthUser } from '@/server/auth/supabaseSession';
import { cancelClub } from '@/server/businessAgent/accounts';

export const dynamic = 'force-dynamic';

/**
 * The signed-in customer cancels their coffee club membership: no more charges,
 * and their pass runs to the end of the month they paid for. `{ ends_on }`, or
 * `{ error }`: not a member, or the agent couldn't be asked. Refunds are the
 * café's to give, in the Business Agent; there's no refund here.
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
  const status = 'ends_on' in result ? 200 : result.error === 'unavailable' ? 503 : 409;
  return NextResponse.json(result, { status, headers: { 'Cache-Control': 'no-store' } });
}
