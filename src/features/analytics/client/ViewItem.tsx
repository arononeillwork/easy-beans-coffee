'use client';

import { useEffect } from 'react';
import { basket, type GaItem } from '../events';
import { track } from './analytics';

/** Counts a look at a product once it's been on screen a second, so swiping past doesn't. */
export function useViewItem(item: GaItem | null, currency?: string): void {
  const key = item ? `${item.item_id}|${item.item_name}` : null;
  useEffect(() => {
    if (!item) return;
    const timer = window.setTimeout(() => track('view_item', basket([item], currency)), 1000);
    return () => window.clearTimeout(timer);
    // One look per product, not per price or render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** The same, for a page rendered on the server. */
export function ViewItem({ item, currency }: { item: GaItem; currency?: string }) {
  useViewItem(item, currency);
  return null;
}
