import { NextResponse } from 'next/server';
import { websiteDrinks } from '@/features/menu/agentMenu';
import { isAccountAuthConfigured } from '@/server/env';
import { getAuthUser } from '@/server/auth/supabaseSession';
import { getOrderByToken } from '@/server/orders/orderRepo';
import { reorderLines } from '@/server/orders/reorder';
import { getCatalogForCheckout } from '@/server/square/catalogCache';
import { getSquareClient } from '@/server/square/client';
import { getPriceBookOrEmpty } from '@/server/square/priceCache';

export const dynamic = 'force-dynamic';

/**
 * One of the signed-in customer's past orders as cart lines, at today's
 * prices, with the names of anything that can't be had again. Read from
 * Square's order, which keeps the ids. Nothing is ordered here.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!isAccountAuthConfigured()) {
    return NextResponse.json({ error: 'accounts_unavailable' }, { status: 503 });
  }
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'not_signed_in' }, { status: 401 });

  const { token } = await params;
  const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'es';

  try {
    const row = /^[0-9a-f]{32}$/.test(token) ? await getOrderByToken(token) : null;
    // Someone else's order answers like one that doesn't exist.
    if (!row?.square_order_id || row.auth_user_id !== user.id) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    const [{ order }, menu, book] = await Promise.all([
      getSquareClient().orders.get({ orderId: row.square_order_id }),
      getCatalogForCheckout(),
      getPriceBookOrEmpty(),
    ]);
    const flavours = new Map(
      websiteDrinks(book).flatMap((drink) => drink.mix?.types.map((type) => [type.name.es, type.name[lang]] as const) ?? []),
    );
    return NextResponse.json(reorderLines(order?.lineItems ?? [], menu, lang, flavours), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('reorder failed', err);
    return NextResponse.json({ error: 'request_failed' }, { status: 500 });
  }
}
