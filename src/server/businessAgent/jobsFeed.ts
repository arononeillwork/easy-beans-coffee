import 'server-only';
import { parseAgentJobs, type AgentJobs } from '@/features/jobs/agentJobs';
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
 * The jobs, the last read while the agent can't be asked, or null: never read,
 * or the café has never put a job on the website (404). Null reads as "no
 * openings right now" — the pages still take CVs for the next one.
 */
export const getAgentJobs: () => Promise<AgentJobs | null> = agentFeed({
  name: 'jobs',
  path: 'jobs',
  env: 'BUSINESS_AGENT_JOBS_URL',
  parse: parseAgentJobs,
  revalidateSeconds: REVALIDATE_SECONDS,
  noneOn404: true,
});
