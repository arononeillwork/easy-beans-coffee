import { NextResponse } from 'next/server';
import { isAccountAuthConfigured } from '@/server/env';
import { getAuthUser } from '@/server/auth/supabaseSession';
import { readClub } from '@/server/businessAgent/accounts';
import { isAppleWalletConfigured } from '@/server/wallet/clubPass';

export const dynamic = 'force-dynamic';

/**
 * The signed-in customer's coffee club, from the Business Agent: their pass
 * (this week's coffee, and their member code for the barcode they show at the
 * counter) or how to join. `club: null` when the café has none or the agent
 * has no club. `unavailable: true` when the agent couldn't be asked just now:
 * the account page then keeps the pass it last read. `wallet`: the member's
 * pass can be added to Apple Wallet (/api/account/club/wallet).
 */
export async function GET() {
  if (!isAccountAuthConfigured()) {
    return NextResponse.json({ error: 'accounts_unavailable' }, { status: 503 });
  }

  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: 'not_signed_in' }, { status: 401 });
  }

  const result = await readClub({ email: user.email, squareCustomerId: user.squareCustomerId });
  const body =
    result.state === 'ok'
      ? { club: result.club, wallet: isAppleWalletConfigured() }
      : { club: null, unavailable: true, wallet: isAppleWalletConfigured() };
  return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
