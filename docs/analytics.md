# Google Analytics

Visits, clicks, baskets and sales go to Google Analytics 4 and show on the Business Agent's
**Analytics** page. Nothing is set up here: the site reads the measurement ID from the Business Agent
(`GET /api/site/1/analytics`, through `/api/analytics`) once Google Analytics is connected there.

- **Asked first.** Nothing loads or is stored until a visitor presses Accept
  (`src/features/analytics/client/Analytics.tsx`). The answer is kept a year; `/cookies` explains and changes it.
- **What's sent** (`src/features/analytics/`): `page_view`, `view_item`, `add_to_cart`, `remove_from_cart`,
  `view_cart`, `begin_checkout`, `purchase`, `generate_lead` (newsletter) and `select_content` for every button
  or link pressed. The coffee club is a product: joining is `begin_checkout`, coming back a member `purchase`.
- **What isn't:** names, emails, phone numbers, order links, and anything pressed on the account or order pages.
- **Sales** are counted when the customer is back from Square and the order is paid. Someone who closes the tab on
  Square's page isn't counted here; Square has every sale.
- **In the web stream** (Google Analytics → Admin → Data streams → Enhanced measurement → the cog), untick
  **Page changes based on browser history events**: the site counts its own pages, and both would count them twice.

To share a link and see what it brings, make it on the Analytics page (it adds `utm_source`, `utm_medium` and
`utm_campaign`).
