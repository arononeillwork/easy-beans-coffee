"use client";

import { createContext, useContext } from "react";
import type { NewsletterTopic } from "@/features/newsletter/agentTopics";

const TopicsContext = createContext<NewsletterTopic[] | null>(null);

/**
 * The subscribe popup's topics, read from the Business Agent by the site
 * layout (server/businessAgent/topicsFeed) and worded for the page's language,
 * so both places that open the popup (the first-visit timer and the
 * announcement bar) show the same chips.
 */
export function NewsletterTopicsProvider({
  topics,
  children,
}: {
  topics: NewsletterTopic[];
  children: React.ReactNode;
}) {
  return (
    <TopicsContext.Provider value={topics}>{children}</TopicsContext.Provider>
  );
}

/** The topics for the popup; null outside the provider (the dialog then uses the site's own). */
export const useNewsletterTopics = () => useContext(TopicsContext);
