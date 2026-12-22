/**
 * Spanish for what Square and the Business Agent hold in English only.
 *
 * Most names are written once for both languages ("Pancakes / Tortitas") and
 * the site shows the right half (see ./bilingual). The rest are English alone:
 * the milks, the syrups, a few items and their descriptions. Until they are
 * written both ways at the source, the Spanish page reads them from here.
 *
 * Matching is on the whole text, ignoring case, spacing and a closing full
 * stop. Text that is reworded at the source no longer matches and shows as it
 * is written there, so an entry here can go stale but cannot show wrong copy.
 * Brand names (Biscoff, Powerade, Gym Nut) are left alone.
 */

const key = (value: string): string => value.trim().replace(/\.$/, '').replace(/\s+/g, ' ').toLowerCase();

const ENTRIES: [english: string, spanish: string][] = [
  // Milks
  ['Whole', 'Entera'],
  ['Semi-skimmed', 'Semidesnatada'],
  ['Oat', 'Avena'],
  ['Oat - gluten free', 'Avena sin gluten'],
  ['Almond', 'Almendra'],
  ['Coconut', 'Coco'],
  ['Lactose free', 'Sin lactosa'],

  // Syrups and purées
  ['Vanilla', 'Vainilla'],
  ['Vanilla - Sugar Free', 'Vainilla sin azúcar'],
  ['Caramel', 'Caramelo'],
  ['Caramel - Sugar Free', 'Caramelo sin azúcar'],
  ['Salted Caramel', 'Caramelo salado'],
  ['Hazelnut', 'Avellana'],
  ['Curacao', 'Curaçao'],
  ['Strawberry', 'Fresa'],
  ['Raspberry', 'Frambuesa'],
  ['Blackberry', 'Mora'],
  ['Passion Fruit', 'Maracuyá'],
  ['Extra Espresso Shot', 'Shot extra de espresso'],

  // Items
  ['Green Tea', 'Té Verde'],
  ['Chocolate Croissant', 'Croissant de Chocolate'],
  ['Ham And Cheese Sambo', 'Sándwich de Jamón y Queso'],
  ['Bacon And Egg Sambo', 'Sándwich de Bacon y Huevo'],
  ['Bacon Sambo', 'Sándwich de Bacon'],
  ['Bacon and Maple', 'Bacon y Sirope de Arce'],
  ['Fresh Fruit and Sweet Drizzle', 'Fruta Fresca y Sirope Dulce'],
  ['Banana and Chocolate', 'Plátano y Chocolate'],
  ['Strawberry and Cream', 'Fresas con Nata'],

  // Pancakes and crêpes
  ['Pancakes or crepes served with bacon and maple syrup.', 'Tortitas o crepes con bacon y sirope de arce.'],
  [
    'Pancakes or crepes with Biscoff spread and crunchy biscuit pieces.',
    'Tortitas o crepes con crema Biscoff y trocitos de galleta crujiente.',
  ],
  [
    'Pancakes or crepes topped with fresh fruit and a sweet drizzle.',
    'Tortitas o crepes con fruta fresca y un toque de sirope dulce.',
  ],
  [
    'Pancakes or crepes with banana, chocolate hazelnut spread and a little crunch.',
    'Tortitas o crepes con plátano, crema de cacao y avellanas y un toque crujiente.',
  ],
  [
    'Pancakes or crepes topped with fresh strawberries, whipped cream and sweet drizzle.',
    'Tortitas o crepes con fresas frescas, nata montada y sirope dulce.',
  ],

  // Coffee bags: one fact per sentence, in the order ./coffeeFacts reads them.
  [
    'Dark roast. Brazil, Mogiana (São Paulo). Caramel, nuts and chocolate: balanced and sweet. Lovely as filter.',
    'Tueste oscuro. Brasil, Mogiana (São Paulo). Caramelo, frutos secos y chocolate: equilibrado y dulce. Delicioso en filtro.',
  ],
  [
    'Decaf. Colombia (Tolima), sugar-cane decaffeinated. Almond, panela and clove: a smooth, sweet espresso.',
    'Descafeinado. Colombia (Tolima), descafeinado con caña de azúcar. Almendra, panela y clavo: un espresso suave y dulce.',
  ],
  [
    'Espresso roast. Brazil, Alta Mogiana (São Paulo), natural process. Sweet chocolate, cacao nibs and almond, with a silky body and sweet finish.',
    'Tueste para espresso. Brasil, Alta Mogiana (São Paulo), proceso natural. Chocolate dulce, nibs de cacao y almendra, con cuerpo sedoso y final dulce.',
  ],
];

const SPANISH = new Map(ENTRIES.map(([english, spanish]) => [key(english), spanish]));

/** The Spanish for an English-only name or description, or the text itself. */
export function spanishFor(value: string): string {
  return SPANISH.get(key(value)) ?? value;
}
