/**
 * Square's names in one language.
 *
 * The café writes a name once in Square for both languages, English first:
 * "Acai Bowl / Bowl de Açaí", "Pancakes / Tortitas", "ONLY 2 | SOLO 2". The
 * till shows it whole; the site shows the half for the language being read.
 * A name with no such pair ("Latte", "Coca Cola") is the same in both, unless
 * the site holds Spanish for it ("Whole" is "Entera"; see ./spanish).
 *
 * Only what is shown is cut. Square is still told ids, and every lookup still
 * uses the whole name.
 */

import { spanishFor } from './spanish';
import type { Bilingual, Lang } from './types';

/** " / " or " | ", spaced, so "50/50" and "and/or" are left alone. */
const BETWEEN = /\s+[/|]\s+/;

export function bilingual(value: string): Bilingual {
  const parts = value.split(BETWEEN).map((part) => part.trim());
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { en: value, es: spanishFor(value) };
  return { en: parts[0], es: parts[1] };
}

export function inLang(value: string, lang: Lang): string {
  return bilingual(value)[lang];
}

/**
 * A description in one language. An item named in both languages has its
 * description written the same way, as an English sentence then a Spanish one;
 * anything else is one language already and is shown as it is.
 */
export function bilingualDescription(description: string, name: string): Bilingual {
  const paired = bilingual(description);
  if (paired.en !== paired.es) return paired;
  const sentences = description.trim().split(/(?<=[.!?])\s+/);
  if (BETWEEN.test(name) && sentences.length === 2) return { en: sentences[0], es: sentences[1] };
  return { en: description, es: spanishFor(description) };
}
