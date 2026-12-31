import type { CartLine, MenuItem, MenuResponse } from '@/features/order/types';
import { inLang, optionName } from '@/features/menu/bilingual';
import type { Lang } from '@/features/menu/types';
import { SERVE_NOTE } from '@/features/menu/compose';

/** A line of the order as Square kept it: ids, so it can be asked for again. */
export interface PastLine {
  name?: string | null;
  quantity: string;
  catalogObjectId?: string | null;
  modifiers?: Array<{ catalogObjectId?: string | null }> | null;
  note?: string | null;
}

export interface Reorder {
  lines: Array<Omit<CartLine, 'lineId'>>;
  /** What can't be had again as it was: sold out, off the menu, or an extra that's gone. */
  missing: string[];
}

/** The café's photos of made drinks are sit-in mugs, never shown on the site: those lines go without one. */
const VESSEL = /hot|iced|caliente|helad|fr[ií]o|takeaway|llevar|\bcan\b|lata/i;

/**
 * A past order as cart lines, at today's prices. A line comes back whole or
 * not at all: a coffee quietly missing its oat milk is worse than being told.
 * Checkout checks everything again.
 *
 * `flavours` turns the ticket's Spanish flavour names into the reader's language.
 */
export function reorderLines(
  past: PastLine[],
  menu: MenuResponse,
  lang: Lang,
  flavours: Map<string, string> = new Map(),
): Reorder {
  const items = new Map<string, MenuItem>();
  for (const category of menu.categories) {
    for (const item of category.items) for (const variation of item.variations) items.set(variation.id, item);
  }

  const result: Reorder = { lines: [], missing: [] };
  for (const line of past) {
    const item = line.catalogObjectId ? items.get(line.catalogObjectId) : undefined;
    const variation = item?.variations.find((v) => v.id === line.catalogObjectId);
    const quantity = Number(line.quantity);
    const modifierIds = (line.modifiers ?? []).map((m) => m.catalogObjectId ?? '');
    const chosen = modifierIds.map((id) => item?.modifierGroups.flatMap((g) => g.modifiers).find((m) => m.id === id));
    const allowed = item?.modifierGroups.every((group) => {
      const count = group.modifiers.filter((m) => modifierIds.includes(m.id)).length;
      return count >= group.minSelected && count <= group.maxSelected;
    });

    if (!item || !variation || item.soldOut || !allowed || chosen.includes(undefined) || !Number.isInteger(quantity) || quantity < 1) {
      result.missing.push(inLang(item?.name ?? line.name ?? '', lang));
      continue;
    }

    const modifiers = chosen.filter((m) => m !== undefined);
    const madeDrink = item.kind === 'drink' && item.variations.some((v) => VESSEL.test(v.name));
    result.lines.push({
      itemId: item.id,
      itemName: inLang(item.name, lang),
      variationId: variation.id,
      variationName: inLang(variation.name, lang),
      modifierIds,
      modifierNames: [...noteParts(line.note, lang, flavours), ...modifiers.map((m) => optionName(m.name)[lang])],
      quantity,
      unitPriceCents: variation.priceCents + modifiers.reduce((sum, m) => sum + m.priceCents, 0),
      kind: item.kind,
      imageUrl: madeDrink ? undefined : (variation.imageUrl ?? item.imageUrl),
      note: line.note || undefined,
    });
  }
  return result;
}

/** The ticket's Spanish note ("en lata", "2 × Fresa, 1 × Mora") as the cart shows it. */
function noteParts(note: string | null | undefined, lang: Lang, flavours: Map<string, string>): string[] {
  return (note ?? '')
    .split(', ')
    .filter(Boolean)
    .map((part) => {
      const vessel = Object.values(SERVE_NOTE).find((words) => words.es === part);
      if (vessel) return vessel[lang];
      const flavour = /^(\d+ × )(.+)$/.exec(part);
      return flavour ? `${flavour[1]}${flavours.get(flavour[2]) ?? flavour[2]}` : part;
    });
}
