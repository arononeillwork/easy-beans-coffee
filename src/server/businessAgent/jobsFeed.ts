import 'server-only';
import { parseAgentJobs, type AgentJobs } from '@/features/jobs/agentJobs';
import { withStandingJobs } from '@/features/jobs/standingJobs';
import { agentFeed } from './feed';

/**
 * The café's open jobs, from the Business Agent's Hiring page: each job the
 * owner switches "On our website" there, while it's open. Public, no sign-in.
 * Its contract lives in the business-agent repo, docs/WEBSITE.md → "Jobs".
 * `BUSINESS_AGENT_JOBS_URL` names another address for it, or `off`.
 */

/** As long as the agent itself caches it: a job switched on or filled there shows here within a minute or two. */
const REVALIDATE_SECONDS = 60;

/**
 * The agent's jobs, the last read while it can't be asked, or null: never read,
 * or the café has no job on the website (404).
 */
const readAgentJobs: () => Promise<AgentJobs | null> = agentFeed({
  name: 'jobs',
  path: 'jobs',
  env: 'BUSINESS_AGENT_JOBS_URL',
  parse: parseAgentJobs,
  revalidateSeconds: REVALIDATE_SECONDS,
  noneOn404: true,
});

/**
 * Whether the site has a jobs page at all: while the agent lists a job on its
 * feed (a job switched "On our website" on its Hiring page). Off there, /jobs
 * and each job's page are not found and Jobs leaves the header, the phone menu,
 * the footer and the sitemap; switch a job back on and they all return within
 * a minute or two. The standing jobs below don't count: they fill the page
 * while it's on, they don't switch it on.
 *
 * Read like the feed: the last good answer while the agent can't be asked, so
 * an outage doesn't take the page away once it has been read.
 */
export async function jobsOnWebsite(): Promise<boolean> {
  return (await readAgentJobs()) !== null;
}

/**
 * The jobs the site shows: the agent's, with the ones the site always shows
 * (the barista job) added when the agent doesn't list them, so /jobs always
 * has an opening (src/features/jobs/standingJobs.ts).
 */
export async function getAgentJobs(): Promise<AgentJobs> {
  return withStandingJobs(await readAgentJobs());
}
