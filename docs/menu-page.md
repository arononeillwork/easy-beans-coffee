# The menu page (`/menu`)

The whole menu on one page, laid out like the café's printed menu (Easy Beans Menu, Draft 42):
four parts, each a sheet of paper on the pink ground, with a sticky row of links to jump between
them and an "Order for collection" button that goes to `/order`.

On a phone the jump row lists only Drinks and Food, centred; wider, it lists every part.
On a computer the button sits at the end of the jump row, after a divider. On a phone or tablet
(narrower than 900px) the jump row keeps the whole width and the button is a full-width pill
docked at the bottom of the screen. It is sticky, not fixed, so it comes to rest under the
"Want it ready when you get here?" band at the end of the menu and never covers the footer.

| Part | What's on it |
| --- | --- |
| Drinks | Daily grind, and Specialties with Tea under it, as price tables (hot / iced; the teas hot only), the two columns ending level on a computer, the milk and syrup boxes with Can it!, cold drinks, alcohol |
| Smoothies & Bakes | Fresh bakes (and cakes) as photo cards, the smoothies (no boosts) |
| Food | Breakfast (no photo; the two to choose from and the extras, from Square), crêpes & pancakes, the açaí bowl with its granola, toppings and sauces, from the kitchen (the chia deal straight under the chia), toasties (a list, like the smoothies) |
| Tostadas | The tostadas (on fresh sourdough) with their extra toppings, deals |

A part with nothing on it today is left out.

The table QR code ("Scan for the menu", `easybeanscoffee.com/menu`) opens this page, so it shows
no newsletter: neither the first-visit popup nor the bar above the header
(`isMenuPage` in `components/marketing/offerSeen.ts`). Visitors get the offer on the next page
they open.

## Live from the Business Agent

It reads exactly what `/order` reads: the agent's menu feed
(`GET https://businesssagent.com/api/site/1/menu`, `getAgentMenu()`), kept five minutes, and
Square through the price book for what is sold out and each extra's own price. The page
regenerates every five minutes (`revalidate = 300`).

- Only what the owner ticked for the website shows (`forWebsite()`, the agent's Menu → Website).
- Names hidden by `SQUARE_EXCLUDE_RULES` (test items, promos) never show.
- Coffee bags are the shop's (`/shop`), not the menu's.
- A few items are left off this page while they stay on sale on `/order`: the Apple Crumble
  Cheesecake and the Granola Yogurt Pot (`NOT_ON_THIS_PAGE` in `menuSheet.ts`).
- Without the feed (local dev, or the agent down) the page falls back on the site's own board
  (`features/menu/drinks.ts`), like `/order` does.

## One espresso

The website sells one espresso: the till's Double Espresso, at its price, called "Espresso"
(`forWebsite()` and `forWebsiteBook()` in `agentMenu.ts`), here and on `/order`. The till's
single shot stays off the website. The in-café screens keep both.

Barry's Tea is "Irish Tea (Barry's)" on the website, in the same two functions. Square, the agent
and the screens keep the till's name.

## Where each section goes

`src/features/menu/sheet/menuSheet.ts` turns the feed into the page. Each of the agent's
sections is matched by the English half of its name ("Classics / Clásicos" → "classics") to a
block on the page (`BLOCKS`): Classics → Daily grind, Bakery and Cake → Fresh bakes, Sambos →
Toasties, and so on. A few items are taken by name from whichever section they're kept in (the
açaí bowl, the Irish breakfasts, the tostadas). A section the page doesn't know still shows, as
its own block on the Food sheet under the agent's name, so nothing added in the agent goes
missing.

The agent's extras lists become the boxes and lines: Milk and Syrup are the "Make it yours" boxes,
Boosts sit with the smoothies, Granola / Toppings / Sauces with the açaí bowl, Extra Shot under the
coffees. A list named for one item, like "Milk / Leche (Americano)", is that item's own line
("With milk +€0.20"), not another box.

Names and descriptions are the agent's, in both languages when it writes them as
"English / Español".

## Allergen dots

`src/features/menu/sheet/marks.ts`. G gluten, D dairy (L in Spanish), E egg (H), N nuts (F),
S soy, V vegan, with a key on each sheet that has any.

The list is the agent's: the menu feed carries `allergens` on each item, and once the agent has
them for an item those are what show. Until then the page shows the marks copied from the printed
menu (`PRINTED`), so nothing that menu marks goes unmarked. An item neither has shows no dots.

## Drawing it

`src/features/menu/sheet/MenuSheets.tsx`, a server component (no client JavaScript). Photos are
the agent's (Square's) through `/api/menu/photo`, else the site's own drink photography.
