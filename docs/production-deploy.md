# Production Deploy (Vercel)

## Environment variables (Vercel → Project → Settings → Environment Variables)

Set for **Production** only — never reuse sandbox values:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://hvjtyzcxmstijbakkqxv.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (server-only secret) |
| `NEXT_PUBLIC_TODO_TABLE` | `ToDo` |
| `NEXT_PUBLIC_BOARD_SUPABASE_URL` | `https://lhakrmmoxaareykglmtx.supabase.co` — the /admin board lives in the BusinessAgent project, not the site's |
| `NEXT_PUBLIC_BOARD_SUPABASE_ANON_KEY` | BusinessAgent → Settings → API → anon key |
| `ADMIN_BOARD_PIN` | The PIN for `/admin`, shared with staff. **Unset = the board stays shut in production.** |
| `SQUARE_ENVIRONMENT` | `production` |
| `SQUARE_ACCESS_TOKEN` | **Production** access token |
| `SQUARE_APPLICATION_ID` | Production application ID |
| `SQUARE_LOCATION_ID` | The café's real location ID |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | From the production webhook subscription |
| `SQUARE_WEBHOOK_NOTIFICATION_URL` | `https://www.easybeanscoffee.com/api/webhooks/square` |
| `SQUARE_EXCLUDE_RULES` | *(optional)* Catalog names to hide, e.g. `starts:test, contains:do not use`. Unset means `starts:test, starts:promo`; empty means filter nothing. |
| `BUSINESS_AGENT_MENU_URL` | *(optional)* Where the menu's listing is read from: the Business Agent's feed. Unset, a Vercel deployment reads `https://businesssagent.com/api/site/1/menu` (Easy Beans) and a laptop reads nothing; `off` switches it off. See `docs/menu.md`. |
| `BUSINESS_AGENT_NEWSLETTER_KEY` | The website key for newsletter sign-ups (server-only secret): Business Agent → Website & SEO → Newsletter sign-ups → **Make a website key** (shown once; making another replaces it). With it, every sign-up, competition entry and unsubscribe is sent on to the café's customers there, with the ticked topics. Unset, nothing is sent (the logs say so). |
| `BUSINESS_AGENT_BUSINESS` | *(optional)* This site's business number on the Business Agent (Easy Beans is `1`, the default). Another business's site built from this code sets its own: the menu, details, reviews, posts, sign-ups and accounts addresses all follow (`https://businesssagent.com/api/site/<number>/…`). Its number is in each address on the agent's Website & SEO page. |
| `BUSINESS_AGENT_DETAILS_URL` | *(optional)* Where the café's address, contacts and opening hours (with closures) are read from: the Business Agent's details feed. Unset, a Vercel deployment reads `https://businesssagent.com/api/site/1/details` (Easy Beans) and a laptop shows the built-in details; `off` switches it off. |
| `BUSINESS_AGENT_REVIEWS_URL` | *(optional)* Where the Google rating and review count are read from: the Business Agent's reviews feed (it reads Google itself, from the café's own Business Profile). Unset, a Vercel deployment reads `https://businesssagent.com/api/site/1/reviews` and a laptop shows no rating; `off` switches it off. The site needs no Google key. |
| `BUSINESS_AGENT_POSTS_URL` | *(optional)* Where the home page's Instagram posts are read from: the Business Agent's posts feed (it holds the Instagram connection). Unset, a Vercel deployment reads `https://businesssagent.com/api/site/1/posts` and a laptop shows the café's own photos; `off` switches it off. The grid needs no Instagram token. |
| `BUSINESS_AGENT_ANALYTICS_URL` | *(optional)* Where the Google Analytics measurement ID is read from: the Business Agent, once Google Analytics is connected there. Unset, the live site reads `https://businesssagent.com/api/site/1/analytics`; previews and laptops count nothing; `off` switches it off. See `docs/analytics.md`. |
| `BUSINESS_AGENT_SITE_URL` | *(optional)* Where sign-ups are sent: unset, a Vercel deployment sends to `https://businesssagent.com/api/site/1` (Easy Beans) and a laptop sends nothing; `off` switches it off. |
| `NEXT_PUBLIC_SITE_URL` | `https://www.easybeanscoffee.com` |
| `CAFE_TIMEZONE` | `Europe/Madrid` |
| `SMTP_HOST` | Mail provider host — offer emails do not send without it |
| `SMTP_PORT` | e.g. `587` |
| `SMTP_SECURE` | `true` only for port 465 |
| `EMAIL_USER` / `EMAIL_PASS` | SMTP credentials (server-only secret) |
| `EMAIL_FROM` | e.g. `Easy Beans <hola@easybeans.es>` |
| `EMAIL_REPLY_TO` | *(optional)* Where replies should land |
| `ADMIN_LEADS_TOKEN` | Shared secret gating `/admin/leads`. **Unset = the page stays shut.** |
| `OFFER_REDEMPTION_ENABLED` | `true` only once the shop is open. Unset means codes are issued but not yet spendable. |
| `CLOUDFLARE_API_TOKEN` · `VERCEL_TOKEN` · `VERCEL_TEAM_ID` | *(optional)* Domain & DNS editing at `/admin/website` — see `docs/website-admin.md` |
| `ANTHROPIC_API_KEY` | *(optional)* Website studio at `/admin/website`. Prices: `WEBSITE_PRICE_NEW_CENTS` / `WEBSITE_PRICE_REDESIGN_CENTS` |
| `OFFER_VALID_DAYS` | *(optional)* Code lifetime in days. Unset means codes never expire. |
| `APPLE_WALLET_PASS_TYPE_ID` · `APPLE_WALLET_TEAM_ID` | *(optional)* "Add to Apple Wallet" on the coffee club pass. Pass Type ID (e.g. `pass.com.easybeanscoffee.club`) and Team ID from developer.apple.com → Certificates, Identifiers & Profiles. Unset = no button. |
| `APPLE_WALLET_CERT` · `APPLE_WALLET_KEY` · `APPLE_WALLET_KEY_PASSPHRASE` | The Pass Type ID certificate and its private key as PEM (pasted, or base64 of the PEM on one line); passphrase only if the key has one. Server-only secrets. |
| `APPLE_WALLET_WWDR` | Apple's WWDR intermediate certificate (G4) as PEM or base64 PEM, from apple.com/certificateauthority. |

## Steps

1. Apply Supabase migrations `supabase/migrations/0003–0005` and `0007` to the production
   project (SQL editor or `supabase db push`). They are idempotent, and
   `supabase/apply-pending.sql` is all of them in one paste.
2. Push to `main` — Vercel auto-builds (`next build`). `vercel.json` only pins the
   framework to Next.js: the Vercel project was created for the old Vite site, and
   its preset would otherwise look for a `dist/` folder.
3. Create a **production** webhook subscription in the Square Developer Console pointing at
   `https://www.easybeanscoffee.com/api/webhooks/square` with `payment.updated`, `order.updated`,
   `order.fulfillment.updated`. Paste its signature key into the env vars and redeploy.
4. The production catalog is managed by the café in Square Dashboard — do **not** run the
   seed script against production (it refuses anyway).
5. Run the launch checklist (`docs/launch-checklist.md`) including one real low-value order
   and the printer test before announcing.

## Notes

- The site is the Vercel project **easy-beans-coffee** under **arononeillworks-projects**
  (vercel.com/arononeillworks-projects/easy-beans-coffee); the domain and every env var above
  belong there. A duplicate project of the same name under the `easy-beans-coffee` team is also
  wired to this repo. Delete it or disconnect its Git, so a push builds one site, not two.
- That project skips commits with no file changes (`git commit --allow-empty` won't redeploy
  it). Redeploy from its Deployments tab, or push a real change.
- DNS for easybeanscoffee.com is at Cloudflare and points at Vercel. Moving the domain between
  Vercel projects needs no DNS change unless Vercel asks for a `_vercel` TXT verification
  record. Add that in Cloudflare.

- Prices/catalog: Square Dashboard is the admin UI. Menu changes appear on the site within
  ~5 minutes (catalog cache TTL); checkout validates against ≤60 s-old data.
- Scratch entries can stay in Square: any item, category, variation or modifier whose name
  matches `SQUARE_EXCLUDE_RULES` is never read. Ops are `starts` / `ends` / `contains` /
  `equals` (`<op>:<text>`, comma- or newline-separated); a bare entry means `starts`, and
  matching ignores case and accents.
- Refunds/cancellations are done in Square Dashboard/POS (Transactions → refund). The site
  reflects cancellations via `order.updated`.
- Roll back = redeploy previous Vercel build; the DB schema is additive-only.
