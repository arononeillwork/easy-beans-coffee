# Easy Beans Coffee — Website + Collection Ordering

Next.js 15 (App Router, TypeScript, MUI) site for the café in San Pedro de Alcántara, with a
Square-powered collection-ordering module at `/order`.

## Stack

- **Next.js 15 / React 19 / MUI 7** — marketing site + API routes, deployed on Vercel
- **Square** — single source of truth for catalog & prices; hosted checkout (CreatePaymentLink
  with an itemized PICKUP order); webhooks drive order status
- **Supabase** — operational data only: `orders`, `webhook_events`, `email_signups`, `ToDo` (admin)
- **common-lib/** — vendored submodule (never edited here), consumed via the `@common-lib` alias
- **Playwright** — basic e2e tests with builder-pattern helpers (`tests/e2e/builders`)

## Develop

```bash
npm install
cp .env.example .env.local   # fill in Supabase + Square sandbox values
npm run dev                  # http://localhost:3000
npm test                     # Playwright (starts dev server itself)
npm run seed:catalog         # seed the Square SANDBOX catalog
npm run media:drinks         # pull the drink photography from Drive and encode it
```

## Key routes

| Route | What |
| --- | --- |
| `/` | Marketing site (ES default, EN toggle) |
| `/menu` | The menu to read, laid out like the printed one (drinks, smoothies & bakes, food, tostadas), with allergen dots; live from the Business Agent's menu feed like `/order`. Links on to `/order` |
| `/shop` | Retail collections (beans, matcha & chai, gift sets) from Square |
| `/shop/[collection]` · `/shop/[collection]/[handle]` | Product grid and product page |
| `/order` | The drink studio: build a drink, then cart → Square hosted checkout |
| `/order/status/[token]` | Live order status (polls; webhook-fed) |
| `/admin` | Internal todo board (Supabase `ToDo`) |
| `/admin/website` | Owner's website desk: domains + Cloudflare DNS editor, and the website studio (redesign / generate a site, regenerate, buy the build-out) |
| `/display-menu` | The in-café TV (portrait): its screen from the Business Agent (`https://businesssagent.com/display-menu`), filling the page, so what's picked on the Business Agent's Screens page shows within a minute; it stands upright on the TV by itself, the same way round as the poster was. `SHOW_SCREENS_PAGE` on the page goes back to the poster of its own: the cake + coffee €7 post, whole, with the handle under it, reloading itself when its picture changes (`SHOW_NEWEST_POST` follows the newest Instagram post instead). The menu board (`features/menu/display`) is kept for when the screen goes back to the menu |
| `/api/menu·prices·checkout·orders/[token]/status·webhooks/square·signup` | Server endpoints |

## The menu

`/menu` is the whole menu on one page, laid out like the café's printed menu: price tables
for the coffees (hot and iced), the milk and syrup boxes, cards for the bakes, the blend bar,
the food and the tostadas, each with its photo and its allergen dots. It reads the same Business
Agent feed as `/order`, every five minutes, and shows only what is ticked for the website. See
`docs/menu-page.md`.

`/order` is the drink studio: one screen showing one drink at full size, which you swipe
sideways to change and reconfigure in place — hot or iced, sit in / takeaway / can, milk,
syrup, purée, cold foam. Choosing caramel on a latte does not tick a box, it turns the cup
on screen into the caramel latte, because the café shoots one.

What the menu *is* ships with the site: `src/features/menu/drinks.ts` (names, copy, which
options each drink takes) and the photography under `public/media/drinks/`, pulled from the
café's Drive library by `npm run media:drinks`. **Square is asked only what things cost**,
once per café day, through `src/server/square/priceCache.ts`. An unreachable Square costs the
prices, never the board. Checkout still re-validates every cent against the live catalog.

### What's on the menu comes from the Business Agent

The café's back office, the Business Agent, keeps the menu once and sends it everywhere: Google Maps,
the screens, the printed menus and this site. The site follows its list — an item taken off the menu
there leaves `/order`, and one added there appears (with a "photo soon" plate until it gets an entry
in `drinks.ts`). Square still prices and takes every order. See `docs/menu.md`.

### Newsletter sign-ups go to the Business Agent too

Every sign-up (the subscribe popup, the newsletter section, the shop page and competition entries)
is kept here in `email_signups` and sent on to the Business Agent, where the person is on the café's
Customers with a yes to marketing and the ticked topics as tags (Learning English, Offers…), so its
campaigns can pick them. Unsubscribes and deleted accounts take that yes back there. It needs the
website key in `BUSINESS_AGENT_NEWSLETTER_KEY` (`docs/production-deploy.md`); without it, or when the
agent is down, sign-ups here carry on as before. `src/server/businessAgent/newsletter.ts`.

The popup's topics come from the agent too (`GET /api/site/<business>/newsletter/topics`): add, reword or
remove one on Website & SEO → Newsletter sign-ups and the popup follows within a minute, with no deploy, and
`/api/signup` takes exactly those. While the agent has never been read, the site's own list stands in
(`src/shared/lib/interests.ts`). `src/server/businessAgent/topicsFeed.ts`; `BUSINESS_AGENT_TOPICS_URL` names
another address, or `off`.

### Address, contacts and opening hours come from the Business Agent

The footer (hours, the days the café is closed soon, address, WhatsApp, email, Instagram, TikTok), the
visit section (the street and town, "open now", directions, WhatsApp) and online ordering's hours all
come from the Business Agent's details feed, `https://businesssagent.com/api/site/1/details`: change
them on the agent's Business and Opening hours pages (and closures on its Calendar) and the site
follows within five minutes, no deploy. Google Maps gets the same from the agent. An agent that can't
be read gives the last details read, and with none the built-in ones in
`src/features/details/agentDetails.ts`. `src/server/businessAgent/detailsFeed.ts`.

### Google reviews, Instagram posts and prices come from the Business Agent

The rating card on the visit section (Google's rating, the review count and the "write a review" link)
reads the agent's reviews feed, `https://businesssagent.com/api/site/1/reviews`: the agent reads Google
itself, from the café's own Business Profile, every hour. The home page's Instagram grid reads its posts
feed, `/api/site/1/posts`: the agent holds the Instagram connection, so the site needs neither a Google
key nor an Instagram token. The menu's prices are the agent's too (`docs/menu.md`); Square still charges
and says what's sold out. Every feed is read the same way (`src/server/businessAgent/feed.ts`): an agent
that can't be read gives the last answer read, and with none the site's own (no rating, the café's own
photos, Square's prices). `/api/status` says what each feed last gave.

### Jobs come from the Business Agent, and every way to apply goes back to it

`/jobs` lists the café's openings: each job the owner switches **On our website** on the agent's Hiring page,
while it's open, read from its jobs feed (`/api/site/1/jobs`, every minute). Each job has its page
(`/jobs/<id>`, which the agent links to) with every way to apply: the form here, an email, an Instagram or
WhatsApp message (each already naming the job), or a CV at the counter. The form (`/api/jobs/apply`) sends the
application with its CV to the agent's Hiring board, using the website key in `BUSINESS_AGENT_NEWSLETTER_KEY`;
when the agent can't take it, it's emailed to the café (`JOBS_EMAIL_TO`, else easybeanscafe@gmail.com) so none is
lost. Each job also has window posters to print, `/jobs/<id>/poster` (and `/jobs/poster?title=Baristas` for a
general one): three designs (Rosa, Crema, Matcha with tear-off tabs), ES + EN or one language, A4 or A3, each
with a QR code that opens the job. `src/features/jobs`, `src/server/businessAgent/jobs.ts`.

**The jobs page is switched on and off in the agent.** While no job is switched **On our website** on Hiring (the
feed answers 404), the site has no jobs page: `/jobs` and `/jobs/<id>` are not found, and Jobs leaves the header,
the phone menu, the footer and the sitemap. Switch a job on and they're back within a minute or two
(`jobsOnWebsite` in `src/server/businessAgent/jobsFeed.ts`). The posters (`/jobs/…/poster`) stay, for printing.

A job's description can be written in both languages on the agent's Hiring page, each half after a line that
names it ("Español", then "English"): `/es/jobs/<id>` shows the Spanish half and `/en/jobs/<id>` the English one,
so the site's language toggle switches it (`descriptionIn` in `src/features/jobs/agentJobs.ts`). Written once, it
shows the same in both. A job can also be **Part or full time** there, said as such here.

The form asks for a CV first, then their Instagram, which is enough on its own to apply: whatever they type or
paste (their @, or the link the Instagram app shares) becomes their username, with an "Is this you?" link to the
profile to check it. It reaches the agent's Hiring board as their Instagram, and they're their @ there until someone
types their name. Without an Instagram, a name and an email. Instagram has no login for personal accounts
any more, so it's typed rather than connected. `src/features/jobs/applicationForm.ts`.

They also tap the languages they speak: the ten most common, shown in the page's language, and any other typed in
and added. They're sent by their English name (others as typed) and kept on the applicant on Hiring
(`COMMON_LANGUAGES` in `src/features/jobs/agentJobs.ts`).

The café is always taking CVs for baristas, so while the jobs page is on, `/jobs` always has its **Barista** job
(part time), even while the agent doesn't list it: the site keeps its own copy of that job from Hiring (same id, so the agent's
links and posters work). Once the agent lists it, the agent's version shows instead, once. An application for it
while the agent doesn't list it reaches the agent's CV pool wanting "Barista" (the agent would refuse a job it doesn't
list as closed), or the café's inbox. To stop showing it, take it out of `STANDING_JOBS` in
`src/features/jobs/standingJobs.ts`.

### A site for another business

Everything a visitor reads that the business changes (its menu and prices, address, contacts, opening
hours and closures, Google rating and Instagram posts) comes from the Business Agent, and every address is
`https://businesssagent.com/api/site/<business>/…`. A site built from this code for another business sets
`BUSINESS_AGENT_BUSINESS` to its number and turns each feed on in the agent (Website & SEO, the steps in
the business-agent repo's `docs/WEBSITE.md`); its own keys are only Square's, for taking orders, and the
website key for sign-ups and accounts. A new feed is one call to `agentFeed()` with its parser.

## Docs

- `docs/menu-page.md` — `/menu`: where each of the agent's sections goes, the allergen dots
- `docs/menu.md` — the drink studio, the photography pipeline and the price book
- `docs/shop.md` — how retail stock is modelled, badged and fulfilled
- `docs/social-feed-setup.md` — Instagram: the grid reads it from the Business Agent; the token here is only for the café TV's poster mode
- `docs/square-sandbox-setup.md` — end-to-end sandbox walkthrough
- `docs/production-deploy.md` — Vercel env + go-live steps
- `docs/website-admin.md` — `/admin/website`: domain & DNS editing and the website studio
- `docs/printer-profile-setup.md` — automatic kitchen tickets
- `docs/troubleshooting.md`, `docs/launch-checklist.md`

## Brand

The site implements **Edition 01 (April 2026)**: Rose Pink `#F79BA4` leads, Grey Limewash holds
the ground, Poppins for display and Figtree for text. Tokens live in `src/theme/brand.ts` and
are applied in `src/theme/theme.ts` — there is no CSS layer. Rose Pink is a fill, never a text
colour; use `rosePinkDeep` for type.

The earlier earth-tone guidelines (`EB_Brand_Guidelines.pdf`) are superseded.

Delivery is still "coming soon" — the extension point is marked in
`src/server/square/checkout.ts` (DELIVERY fulfillment). The shop is collection-only by design.
