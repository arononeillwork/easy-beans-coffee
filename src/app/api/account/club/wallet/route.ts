import { NextResponse } from 'next/server';
import { isAccountAuthConfigured } from '@/server/env';
import { getAuthUser } from '@/server/auth/supabaseSession';
import { clubFor } from '@/server/businessAgent/accounts';
import { getCustomerById } from '@/server/square/customers';
import { buildClubPass, isAppleWalletConfigured, walletPassFor } from '@/server/wallet/clubPass';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * The signed-in member's coffee club pass for Apple Wallet (`.pkpass`): their
 * member code from the club (Square, through the Business Agent) and their name
 * from their Square customer record. Opened on an iPhone it goes straight into
 * Wallet. `?lang=es|en` picks the pass's language.
 */
export async function GET(request: Request) {
  if (!isAccountAuthConfigured() || !isAppleWalletConfigured()) {
    return NextResponse.json({ error: 'wallet_unavailable' }, { status: 503 });
  }

  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: 'not_signed_in' }, { status: 401 });
  }

  const club = await clubFor({ email: user.email, squareCustomerId: user.squareCustomerId });
  const pass = walletPassFor(club);
  if (!club || !pass) {
    return NextResponse.json({ error: 'no_pass' }, { status: 404 });
  }

  let name: string | null = null;
  if (user.squareCustomerId) {
    try {
      const customer = await getCustomerById(user.squareCustomerId);
      name = [customer?.givenName, customer?.familyName].filter(Boolean).join(' ') || null;
    } catch {
      // The pass still works without a name: the email goes in its place.
    }
  }

  const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'es';
  try {
    const file = await buildClubPass({ clubName: club.name, ...pass, name, email: user.email, lang });
    return new NextResponse(new Uint8Array(file), {
      headers: {
        'Content-Type': 'application/vnd.apple.pkpass',
        'Content-Disposition': 'attachment; filename="easy-beans-club.pkpass"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[wallet] could not sign the club pass', error);
    return NextResponse.json({ error: 'wallet_failed' }, { status: 500 });
  }
}
