'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { track } from '@/features/analytics/client/analytics';
import { basket, lineItem } from '@/features/analytics/events';
import type { CartLine } from '../types';
import { loadCart, saveCart, clearCart as clearStored } from '../lib/cartStorage';

export interface CartApi {
  lines: CartLine[];
  count: number;
  subtotalCents: number;
  addLine: (line: CartLine) => void;
  addLines: (lines: CartLine[]) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  removeLine: (lineId: string) => void;
  clear: () => void;
}

/** Tells Google Analytics (when the visitor allows it) that more or fewer of a line are in the basket. */
function countChange(line: CartLine, by: number) {
  if (by) track(by > 0 ? 'add_to_cart' : 'remove_from_cart', basket([lineItem(line, Math.abs(by))]));
}

/** Cart state persisted to localStorage so an accidental refresh keeps the order. */
export function useCart(): CartApi {
  const [lines, setLines] = useState<CartLine[]>([]);

  useEffect(() => {
    setLines(loadCart());
  }, []);

  const persist = useCallback((next: CartLine[]) => {
    setLines(next);
    saveCart(next);
  }, []);

  const addLines = useCallback(
    (added: CartLine[]) => {
      persist([...lines, ...added]);
      added.forEach((line) => countChange(line, line.quantity));
    },
    [lines, persist],
  );

  const addLine = useCallback((line: CartLine) => addLines([line]), [addLines]);

  const updateQuantity = useCallback(
    (lineId: string, quantity: number) => {
      const line = lines.find((l) => l.lineId === lineId);
      if (line) countChange(line, Math.max(0, quantity) - line.quantity);
      if (quantity <= 0) {
        persist(lines.filter((l) => l.lineId !== lineId));
      } else {
        persist(lines.map((l) => (l.lineId === lineId ? { ...l, quantity } : l)));
      }
    },
    [lines, persist],
  );

  const removeLine = useCallback(
    (lineId: string) => {
      const line = lines.find((l) => l.lineId === lineId);
      persist(lines.filter((l) => l.lineId !== lineId));
      if (line) countChange(line, -line.quantity);
    },
    [lines, persist],
  );

  const clear = useCallback(() => {
    setLines([]);
    clearStored();
  }, []);

  const { count, subtotalCents } = useMemo(
    () => ({
      count: lines.reduce((sum, l) => sum + l.quantity, 0),
      subtotalCents: lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0),
    }),
    [lines],
  );

  return { lines, count, subtotalCents, addLine, addLines, updateQuantity, removeLine, clear };
}
