import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bilingual, bilingualDescription, inLang } from '@/features/menu/bilingual';
import { coffeeFacts } from '@/features/menu/coffeeFacts';

test('a name written for both languages shows one half', () => {
  assert.deepEqual(bilingual('Pancakes / Tortitas'), { en: 'Pancakes', es: 'Tortitas' });
  assert.deepEqual(bilingual('BREAKFAST ONLY 2 | SOLO 2'), { en: 'BREAKFAST ONLY 2', es: 'SOLO 2' });
  assert.equal(inLang('50/50', 'es'), '50/50');
});

test('an English-only name the site knows is Spanish on the Spanish page', () => {
  assert.deepEqual(bilingual('Whole'), { en: 'Whole', es: 'Entera' });
  assert.equal(inLang('Oat - gluten free', 'es'), 'Avena sin gluten');
  assert.equal(inLang('Bacon And Egg Sambo', 'es'), 'Sándwich de Bacon y Huevo');
  assert.equal(inLang('Bacon And Egg Sambo', 'en'), 'Bacon And Egg Sambo');
});

test('a name the site has no Spanish for is shown as written', () => {
  assert.deepEqual(bilingual('Gym Nut'), { en: 'Gym Nut', es: 'Gym Nut' });
});

test('an English-only description is Spanish on the Spanish page', () => {
  const description = bilingualDescription('Pancakes or crepes served with bacon and maple syrup.', 'Bacon and Maple');
  assert.equal(description.en, 'Pancakes or crepes served with bacon and maple syrup.');
  assert.equal(description.es, 'Tortitas o crepes con bacon y sirope de arce.');
});

test('a coffee bag reads as the same facts in Spanish', () => {
  const english = 'Dark roast. Brazil, Mogiana (São Paulo). Caramel, nuts and chocolate: balanced and sweet. Lovely as filter.';
  const spanish = bilingualDescription(english, 'Coco Brew').es;
  assert.deepEqual(
    coffeeFacts(spanish)?.map((fact) => fact.kind),
    coffeeFacts(english)?.map((fact) => fact.kind),
  );
  assert.equal(coffeeFacts(spanish)?.[0].text, 'Tueste oscuro');
});

test('a description of two sentences in each language shows only the reader’s', () => {
  const text = 'Açaí bowl with gluten-free granola included. Choose your toppings and sauces. Bowl de açaí con granola sin gluten incluida. Elige tus toppings y salsas.';
  assert.deepEqual(bilingualDescription(text, 'Acai Bowl / Bowl de Açaí'), {
    en: 'Açaí bowl with gluten-free granola included. Choose your toppings and sauces.',
    es: 'Bowl de açaí con granola sin gluten incluida. Elige tus toppings y salsas.',
  });
});
