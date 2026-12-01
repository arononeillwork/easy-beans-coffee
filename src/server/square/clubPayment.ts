import 'server-only';
import type { Square } from 'square';
import { getLocationId, getSquareClient } from './client';
import { findCustomerByEmail } from './customers';
import { getCafeTimezone } from '../env';

/** Square invoice states that mean the money never arrived. */
const NOT_PAID = new Set(['UNPAID', 'PARTIALLY_PAID', 'FAILED']);

/** Today in the café's time zone, `YYYY-MM-DD`: when an invoice counts as due. */
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: getCafeTimezone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );

export interface ClubPaymentProblem {
  /** Square's own page to pay that invoice, with any card. */
  payUrl: string | null;
}

/**
 * Whether the latest subscription invoice is unpaid and due: a declined card.
 * The Business Agent can count a member as paid the moment Square creates the
 * subscription; Square's invoice says whether the money came. Their newest
 * subscription invoice decides, so a member who paid it afterwards is fine.
 */
export function clubPaymentProblem(invoices: Square.Invoice[], on: string = today()): ClubPaymentProblem | null {
  const latest = invoices
    .filter((inv) => inv.subscriptionId)
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0];
  if (!latest || !NOT_PAID.has(latest.status ?? '')) return null;
  const due = latest.paymentRequests?.map((r) => r.dueDate).filter(Boolean).sort()[0];
  if (due && due > on) return null;
  return { payUrl: latest.publicUrl ?? null };
}

/**
 * Asks Square about this person's club payment. Null when it's fine, or when
 * Square can't be asked: the pass then stays as the Business Agent has it.
 */
export async function checkClubPayment(person: {
  email: string;
  squareCustomerId: string | null;
}): Promise<ClubPaymentProblem | null> {
  try {
    const customerId = person.squareCustomerId ?? (await findCustomerByEmail(person.email))?.id ?? null;
    if (!customerId) return null;
    const res = await getSquareClient().invoices.search({
      query: {
        filter: { locationIds: [getLocationId()], customerIds: [customerId] },
        sort: { field: 'INVOICE_SORT_DATE', order: 'DESC' },
      },
      limit: 20,
    });
    return clubPaymentProblem(res.invoices ?? []);
  } catch (err) {
    console.error('Square club payment check failed', { message: err instanceof Error ? err.message : String(err) });
    return null;
  }
}
