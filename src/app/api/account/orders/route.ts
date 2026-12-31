import { NextResponse } from 'next/server';
import { isAccountAuthConfigured } from '@/server/env';
import { getAuthUser } from '@/server/auth/supabaseSession';
import { listOrdersForUser } from '@/server/orders/orderRepo';
import { isPlacedOrder, toAccountOrder } from '@/server/orders/accountOrders';
import { syncOrderFromSquare } from '@/server/orders/orderSync';
import { shouldSyncFromSquare } from '@/server/orders/statusMapping';

export const dynamic = 'force-dynamic';

/**
 * The signed-in customer's paid collection orders, newest first. Every order is
 * placed from an account (see /api/checkout), so this is their full history
 * on the site; each one links to its own live status page. A recent checkout
 * still marked unpaid is checked with Square first, so one just paid isn't missed.
 */
export async function GET() {
  if (!isAccountAuthConfigured()) {
    return NextResponse.json({ error: 'accounts_unavailable' }, { status: 503 });
  }

  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: 'not_signed_in' }, { status: 401 });
  }

  try {
    const rows = await Promise.all(
      (await listOrdersForUser(user.id)).map(async (row) => {
        const unsure =
          row.payment_status === 'PENDING' &&
          shouldSyncFromSquare(row.payment_status, row.fulfillment_status, row.created_at, Date.now());
        if (!unsure || !row.square_order_id) return row;
        try {
          const synced = await syncOrderFromSquare(row.square_order_id);
          return { ...row, payment_status: synced.paymentStatus, fulfillment_status: synced.fulfillmentStatus };
        } catch (err) {
          console.warn('order list sync failed', (err as Error).message);
          return row;
        }
      }),
    );
    return NextResponse.json(
      { orders: rows.map(toAccountOrder).filter(isPlacedOrder) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    console.error('account orders read failed', err);
    return NextResponse.json({ error: 'request_failed' }, { status: 500 });
  }
}
