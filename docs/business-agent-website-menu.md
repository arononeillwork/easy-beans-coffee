# Business Agent — choosing what goes on the website (spec)

**Status: both sides built, nothing deployed.** The agent side is on branch `website-menu-choice` in the
`business-agent` repo (the Menu page's **Website** tab, `/menu/website`), in pull request #286. This is what the Business Agent
(the Cloudflare Worker at businesssagent.com; `worker/site.ts`, `shared/websiteFeed.ts` and
`docs/WEBSITE.md` in the agent's repo) needs so the owner chooses, in the agent, which menu items
appear on their website and how long customers' devices keep the menu photos.

## Why

The agent's menu follows Square, and its menu feed (`GET /api/site/<business>/menu`) sends the
website everything on it. So anything added in Square — a deal, a bag of beans, a test item — is on
the website within minutes. The owner wants a step in between, kept in the agent with everything
else, not on the website.

## In the agent's UI: Menu → Website

A **Website** tab on the Menu page, next to Items and Design (`/menu/website`, admins). Website & SEO's
"The menu on your website" card links to it.

- Every item on the agent's Menu page (the sections it already sends; not the extras / modifier
  lists), as a tile: Square photo, name, price, section. A tick on each: **on the website**.
  "Tick all" / "Untick all" per section. One Save.
- Until the owner first saves, nothing has been chosen and every item is on the website (what
  happens today).
- Once they have saved, an item new in Square (no decision yet) shows at the top as **New**, unticked,
  and is **not** on the website until they tick it.
- Unticked items stay on the agent's other outputs (screens, printed menus, Google Maps). This is
  the website only.
- **Photo storage on customers' devices**: a select with Don't keep (0), 1 hour (3600), 1 day
  (86400), 1 week (604800), 30 days (2592000, the default) and 1 year (31536000). Help text: a
  photo replaced in Square gets a new address, so it shows straight away whatever is chosen; this
  only trades page speed and data.
- The Business Agent MCP should get the same through `read_page` / `save_page_record`, so the owner
  can say "take the coffee bags off the website".

## Storage (agent database)

As built: `recipes.on_website` (null = not decided, true/false) on each menu item, and
`settings.website_photo_cache_seconds` (default 2592000), added by the agent's `website_menu_choice`
migration. That migration also drops the two empty tables (`website_menu_choices`, `website_settings`)
created by hand on 2026-12-02, which the agent's rules don't allow; they were never used.
`supabase/business-agent-website-menu.sql` here is the record of that hand-made step only.

## In the menu feed (what the website reads)

Two additions to the version 1 feed; both optional, so older sites and older agents keep working:

```jsonc
{
  "version": 1,
  "business": { "id": 1, "name": "Easy Beans Coffee", "currency": "EUR" },
  "sections": [
    {
      "name": "Coffee Bags",
      "extras": false,
      "items": [
        // false: the owner hasn't put it on the website (or it's new since they chose).
        { "name": "Santa Roaster", "square_id": "…", "on_website": false /* … */ }
      ]
    }
  ],
  // The owner's website settings.
  "website": { "photo_cache_seconds": 2592000 }
}
```

- `on_website` on every non-extras item: `true` if ticked, or when the owner has never saved a
  choice; `false` if unticked, or new since they chose. Keep sending the items marked `false`:
  the website's in-café screens (`/display-menu`) read the same feed and show the whole menu.
- `website.photo_cache_seconds`: the chosen time, or omit `website` for the default.

The website (since this change): drops `on_website: false` items from `/order`, the home page and
`/api/prices` (`forWebsite()` in `src/features/menu/agentMenu.ts`), and serves menu photos from
`/api/menu/photo` with `Cache-Control: max-age=<photo_cache_seconds>` (default 30 days, capped at a
year). The feed is read every five minutes, so a choice saved in the agent is on the site within
about five minutes, and a new cache time reaches devices within the hour.
