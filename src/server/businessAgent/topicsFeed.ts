import "server-only";
import {
  parseAgentTopics,
  type AgentTopics,
} from "@/features/newsletter/agentTopics";
import { agentFeed } from "./feed";

/**
 * The newsletter's topics as the Business Agent has them, for the subscribe
 * popup on every page and for `/api/signup`'s check of what it takes. Public,
 * with no sign-in. Its contract lives in the business-agent repo,
 * docs/WEBSITE.md → "Newsletter sign-ups".
 * `BUSINESS_AGENT_TOPICS_URL` names another address for it, or `off`.
 */

/** As long as the agent itself caches it, so a topic added there is on the popup within a minute or so. */
const REVALIDATE_SECONDS = 60;

/**
 * The topics, the last ones read while the agent can't be asked (404 while
 * sign-ups are switched off there, 503, down), or null: never read, and the
 * site's own list stands in.
 */
export const getAgentTopics: () => Promise<AgentTopics | null> = agentFeed({
  name: "newsletter topics",
  path: "newsletter/topics",
  env: "BUSINESS_AGENT_TOPICS_URL",
  parse: parseAgentTopics,
  revalidateSeconds: REVALIDATE_SECONDS,
});
