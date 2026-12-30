import 'server-only';
import { parseMeasurementId } from '@/features/analytics/events';
import { agentFeed } from './feed';

/**
 * The café's Google Analytics measurement ID, from the Business Agent once
 * Google Analytics is connected there (its docs/WEBSITE.md → "Google
 * Analytics"), so nothing is set up here. 404 while there's none.
 * `BUSINESS_AGENT_ANALYTICS_URL` names another address for it, or `off`.
 */
const readFeed = agentFeed({
  name: 'analytics',
  path: 'analytics',
  env: 'BUSINESS_AGENT_ANALYTICS_URL',
  parse: parseMeasurementId,
  revalidateSeconds: 300,
  noneOn404: true,
});

/** Null on a preview deployment too: trying the site out mustn't count as visits. */
export const getMeasurementId = async (): Promise<string | null> =>
  process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production' ? null : readFeed();
