import { NextResponse } from 'next/server';
import { clubApiHealth } from '@/server/businessAgent/accounts';

export const dynamic = 'force-dynamic';

/**
 * Whether members' passes can be read right now: the uptime check for the coffee
 * club on the account page (.github/workflows/club-uptime.yml asks every half
 * hour through the café's day, and tests/live checks it each morning).
 *
 * 200 `{ ok: true }` when the Business Agent's account API answers; 503 with
 * what went wrong otherwise ("unreachable", "http_503", "no_key", "off"), so any
 * monitor that only looks at the status works too. It says nothing about
 * anyone: the agent is asked about an address that is nobody's.
 *
 * Asked at most once every 30 s however often this is called, so it can't be
 * used to lean on the agent.
 */

const KEEP_MS = 30_000;
let last: { at: number; body: { ok: boolean; outcome: string; ms: number } } | null = null;

export async function GET() {
  if (!last || Date.now() - last.at > KEEP_MS) {
    const body = await clubApiHealth();
    last = { at: Date.now(), body };
  }
  return NextResponse.json(
    { ...last.body, checked_at: new Date(last.at).toISOString() },
    { status: last.body.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
