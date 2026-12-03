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
 * The jobs the site shows: the agent's, with the ones the site always shows
 * (the barista job) added when the agent doesn't list them, so /jobs always
 * has an opening (src/features/jobs/standingJobs.ts).
 */
export async function getAgentJobs(): Promise<AgentJobs> {
  return withStandingJobs(await readAgentJobs());
}
