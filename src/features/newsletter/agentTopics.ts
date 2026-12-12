/**
 * The newsletter's topics as the Business Agent has them (Website & SEO →
 * Newsletter sign-ups), for the subscribe popup's chips and for checking what
 * `/api/signup` takes. Add, reword or remove a topic there and the popup
 * follows within a minute, with no deploy here.
 *
 * The feed's contract lives in the business-agent repo, docs/WEBSITE.md →
 * "Newsletter sign-ups" (`GET /api/site/<business>/newsletter/topics`). This
 * module is the plain-data half, parsed and unit-tested without a network
 * call; the fetch is server/businessAgent/topicsFeed.
 *
 * While the agent has never been read (a laptop, a test run, the agent down
 * since the last deploy), the site's own list stands in: the keys in
 * src/shared/lib/interests.ts with the words in the locale dictionaries.
 */
import type { Lang } from "@/i18n/config";
import { INTEREST_KEYS } from "@/shared/lib/interests";

/** One chip: the key `/api/signup` sends on, and its words in the page's language. */
export interface NewsletterTopic {
  key: string;
  label: string;
}

/** The agent's feed (version 1), as far as the site reads it. */
export interface AgentTopics {
  version: 1;
  topics: { key: string; labels: Record<Lang, string> }[];
}

/** What a topic key may look like: the agent makes them from the topic's name ("aprender-ingles"). */
export const TOPIC_KEY_RE = /^[a-z0-9][a-z0-9_-]{0,59}$/;

/** The agent allows up to 12; a little room over that, never an unbounded list on the page. */
const MAX_TOPICS = 20;

/**
 * The feed, checked; null when it isn't one (the site keeps what it had).
 * A topic that isn't well formed is left out rather than costing the rest.
 */
export function parseAgentTopics(raw: unknown): AgentTopics | null {
  if (!raw || typeof raw !== "object") return null;
  const feed = raw as { version?: unknown; topics?: unknown };
  if (feed.version !== 1 || !Array.isArray(feed.topics)) return null;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const topics: AgentTopics["topics"] = [];
  for (const item of feed.topics) {
    if (!item || typeof item !== "object") continue;
    const t = item as { key?: unknown; label?: unknown; labels?: unknown };
    const key = text(t.key);
    if (!TOPIC_KEY_RE.test(key) || topics.some((x) => x.key === key)) continue;
    const labels = (
      t.labels && typeof t.labels === "object" ? t.labels : {}
    ) as Record<string, unknown>;
    const fallback = text(t.label);
    const en = text(labels.en) || fallback;
    const es = text(labels.es) || fallback;
    if (!en || !es) continue;
    topics.push({ key, labels: { en, es } });
    if (topics.length >= MAX_TOPICS) break;
  }
  return { version: 1, topics };
}

/** The site's own topics, worded from the dictionary, for when the agent has never been read. */
export function builtInTopics(
  words: Record<string, string>,
): NewsletterTopic[] {
  return INTEREST_KEYS.map((key) => ({ key, label: words[key] ?? key }));
}

/** The chips for a page in `lang`: the agent's topics, or with none read, the site's own. */
export function topicsFor(
  feed: AgentTopics | null,
  lang: Lang,
  words: Record<string, string>,
): NewsletterTopic[] {
  return feed
    ? feed.topics.map((t) => ({ key: t.key, label: t.labels[lang] }))
    : builtInTopics(words);
}

/** The keys a sign-up may carry right now: the agent's, or with none read, the site's own. */
export const topicKeys = (feed: AgentTopics | null): readonly string[] =>
  feed ? feed.topics.map((t) => t.key) : INTEREST_KEYS;
