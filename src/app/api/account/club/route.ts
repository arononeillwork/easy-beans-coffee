import { NextResponse } from 'next/server';
import { isAccountAuthConfigured } from '@/server/env';
import { getAuthUser } from '@/server/auth/supabaseSession';
import { clubFor } from '@/server/businessAgent/accounts';
import { checkClubPayment } from '@/server/square/clubPayment';
import type { AccountClub } from '@/features/account/types';

export const dynamic = 'force-dynamic';

/**
 * The signed-in customer's coffee club, from the Business Agent: their pass
 * (this week's coffee, and their member code for the barcode they show at the
 * counter) or how to join. `club: null` when the café has none or the agent
 * couldn't be asked: the account page then shows no club card.
 */
export async function GET() {
  if (!isAccountAuthConfigured()) {
    return NextResponse.json({ error: 'accounts_unavailable' }, { status: 503 });
  }

  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: 'not_signed_in' }, { status: 401 });
  }

  const person = { email: user.email, squareCustomerId: user.squareCustomerId };
  const club = await withSquarePayment(await clubFor(person), person);
  return NextResponse.json({ club }, { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * The Business Agent can count a member as paid as soon as Square makes the
 * subscription, even when the card is then declined. Square's invoice is the
 * word on the money: unpaid and due, the pass says the payment failed, gives
 * no coffee this week, and links to Square's page to pay it.
 */
async function withSquarePayment(
  club: AccountClub | null,
  person: { email: string; squareCustomerId: string | null },
): Promise<AccountClub | null> {
  const pass = club?.pass;
  if (!club || !pass || (pass.standing !== 'active' && pass.standing !== 'ending' && pass.standing !== 'payment_failed')) {
    return club;
  }
  const problem = await checkClubPayment(person);
  if (!problem) return club;
  return { ...club, pass: { ...pass, standing: 'payment_failed', left_this_week: 0, pay_url: problem.payUrl } };
}
