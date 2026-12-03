import type { PublicOrderStatus } from '@/features/order/types';
import type { ClubHours } from '@/features/club/agentClub';

/**
 * The account profile as `/api/account` serves it — a client-side mirror of
 * the server's `CustomerProfile` (src/server/square/customers.ts), which is
 * itself the slice of Square's customer record the site uses.
 */
export interface AccountAddress {
  addressLine1: string | null;
  addressLine2: string | null;
  locality: string | null;
  postalCode: string | null;
}

export interface AccountProfile {
  id: string;
  emailAddress: string | null;
  givenName: string | null;
  familyName: string | null;
  phoneNumber: string | null;
  /** `YYYY-MM-DD`. */
  birthday: string | null;
  address: AccountAddress | null;
}

/**
 * One collection order on the account page, as `/api/account/orders` serves
 * it. `status` is the same customer-facing status the order's own status page
 * shows; `token` opens that page.
 */
export interface AccountOrder {
  token: string;
  /** Last six of the Square order id, as the receipt and the counter call it. */
  orderNumber: string | null;
  createdAt: string;
  status: PublicOrderStatus;
  totalCents: number;
  currency: string;
  /** "2 × Flat white", one entry per line. */
  items: string[];
}

/**
 * The editable subset, as the PUT endpoint expects it. The email is the
 * Supabase Auth login key and is not edited through the profile.
 */
export interface AccountUpdate {
  givenName?: string;
  familyName?: string;
  phoneNumber?: string;
  birthday?: string;
  address?: {
    addressLine1: string;
    addressLine2?: string;
    locality?: string;
    postalCode?: string;
  } | null;
}

/**
 * The coffee club as `/api/account/club` serves it, from the Business Agent
 * (its account summary's `club`; docs/WEBSITE.md there). Null when the café
 * has no club, or the agent couldn't be asked.
 */
export interface AccountClub {
  name: string;
  /** A month, in `currency`. */
  price: number;
  currency: string;
  /** So many free coffees each `period`: a day, a week or a month (both missing from an older agent: see clubAllowance). */
  coffees?: number;
  period?: 'day' | 'week' | 'month';
  coffees_per_week: number;
  /** As many coffees as they like at `hours`, one per order, rather than `coffees_per_week` (missing from an older agent). */
  unlimited?: boolean;
  /**
   * One coffee a day rather than so many a week (missing from an older agent): `pass.left_this_week` is then today's,
   * 1 until it's had and 0 after, back to 1 the next day.
   */
  daily?: boolean;
  /** When the free coffee can be had; null: whenever the café is open. */
  hours?: ClubHours | null;
  /** Square's checkout page to join; null for a member, or while the café isn't taking members. */
  join_url: string | null;
  /** Their membership; null when they aren't a member (or it has ended). */
  pass: {
    standing: 'active' | 'ending' | 'pending' | 'paused' | 'payment_failed';
    used_this_week: number;
    /** What they've had this period (missing from an older agent). */
    used_in_period?: number;
    /** Left this period (today's, this week's or this month's, despite the name); 0 unless the membership is active and paid. */
    left_this_week: number;
    /** This week's Monday (`YYYY-MM-DD`): a new week's coffees start then. */
    week_start: string;
    started_on: string | null;
    /** The last day a cancelled membership runs. */
    ends_on: string | null;
    /**
     * Their member code (8 letters and digits), shown as a Code 128 barcode. Null until the agent gives one, and
     * while a month is owed (`payment_failed`): no barcode then.
     */
    card_code?: string | null;
  } | null;
  /**
   * Square couldn't take a month (their card was declined): `pay_url` is Square's page to pay it, which takes
   * another card too, the way to try again. `first_month`: they signed up but the first payment never went
   * through, so they aren't a member and have no pass until it's paid. Null (or missing, from an older agent)
   * when nothing's owed.
   */
  payment_failed?: { first_month: boolean; pay_url: string | null } | null;
}
