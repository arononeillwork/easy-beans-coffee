/**
 * A coffee bag's description, read as the facts it already lists.
 *
 * The bag copy in the Business Agent is written one fact per sentence, always
 * in the same order: roast, origin, tasting notes, and sometimes a tip
 * ("Dark roast. Brazil, Mogiana (São Paulo). Caramel, nuts and chocolate:
 * balanced and sweet. Lovely as filter."). A single-size bag is led by its
 * size, added by the site ("250g bag." / "Bolsa de 250g."). Laid out as a
 * paragraph it reads as a wall of text; as labelled rows it can be scanned.
 *
 * Copy that doesn't follow the pattern (fewer than three facts) gets null, and
 * the page shows it as the paragraph it is.
 */

export type CoffeeFactKind = 'size' | 'roast' | 'origin' | 'notes' | 'tip';

export interface CoffeeFact {
  kind: CoffeeFactKind;
  text: string;
}

/** "250g bag", "1 kg bag", "Bolsa de 250g" → the size alone. */
const SIZE_SENTENCE = /^(?:(\d+(?:[.,]\d+)?\s?(?:g|kg)) bag|bolsa de (\d+(?:[.,]\d+)?\s?(?:g|kg)))$/i;

/** Not shown as a roast: the owner's choice for Puchero, the one bag that says it. */
const ESPRESSO_ROAST = /^(espresso roast|tueste para espresso)$/i;

/** Sentences end at a full stop followed by a space and a capital or digit. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ0-9])/u)
    .map((part) => part.trim().replace(/\.$/, '').trim())
    .filter(Boolean);
}

export function coffeeFacts(description: string): CoffeeFact[] | null {
  const parts = sentences(description);
  const facts: CoffeeFact[] = [];

  const size = parts[0]?.match(SIZE_SENTENCE);
  if (size) {
    facts.push({ kind: 'size', text: size[1] ?? size[2] });
    parts.shift();
  }

  const [roast, origin, notes, ...rest] = parts;
  if (!roast || !origin || !notes) return null;

  if (!ESPRESSO_ROAST.test(roast)) facts.push({ kind: 'roast', text: roast });
  facts.push({ kind: 'origin', text: origin }, { kind: 'notes', text: notes });
  if (rest.length > 0) facts.push({ kind: 'tip', text: rest.join('. ') });
  return facts;
}
