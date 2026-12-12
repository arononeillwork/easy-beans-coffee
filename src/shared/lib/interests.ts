/**
 * The site's own newsletter topics: the stand-in for the Business Agent's,
 * which the subscribe popup and `/api/signup` read live
 * (src/features/newsletter/agentTopics.ts). These show only while the agent
 * has never been read (a laptop, a test run, the agent down since the last
 * deploy), so keep them in step with Website & SEO → Newsletter sign-ups
 * there. Their words live in the locale dictionaries under `popup.interests`.
 */
export const INTEREST_KEYS = [
  'coffee',
  'spanish',
  'english',
  'menu',
  'events',
  'offers',
  'dropshipping',
] as const;

export type InterestKey = (typeof INTEREST_KEYS)[number];
