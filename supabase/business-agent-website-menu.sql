-- Business Agent database (Supabase project BusinessAgent), not the site's own.
--
-- Applied to BusinessAgent on 2026-12-02; empty, for the agent to use (and
-- reshape) when it builds Website & SEO → Menu. See docs/business-agent-website-menu.md.
--
-- What a business's website shows from the agent's menu, chosen in the agent.
-- The agent's menu follows Square, so an item added in Square reaches the
-- agent's feed by itself; the website shows an item only once the owner has
-- ticked it: one row per item they have decided on. An item with
-- no row (new in Square) waits, hidden. With no rows at all for a business
-- nothing has been chosen yet and its website shows everything the agent lists.
create table if not exists public.website_menu_choices (
  business_id integer not null references public.business (id) on delete cascade,
  -- The item's Square name, normalized (lower case, accents and punctuation
  -- folded): the key the website joins Square, the agent and its own copy on.
  item_key text not null,
  -- The name as it was when decided, for reading the table by eye.
  name text not null,
  shown boolean not null,
  decided_at timestamptz not null default now(),
  primary key (business_id, item_key)
);

-- The business's website settings, one row per business.
create table if not exists public.website_settings (
  business_id integer primary key references public.business (id) on delete cascade,
  -- How long customers' devices keep menu photos before downloading them again.
  menu_photo_cache_seconds integer not null default 2592000
    check (menu_photo_cache_seconds in (0, 3600, 86400, 604800, 2592000, 31536000)),
  updated_at timestamptz not null default now()
);

comment on table public.website_menu_choices is
  'Which menu items a business''s website shows (Website & SEO → Menu; sent as on_website in the menu feed). No policies by design: only the Worker (service role) reads/writes.';
comment on table public.website_settings is
  'A business''s website settings (menu photo device-cache time, sent in the menu feed). No policies by design: only the Worker (service role) reads/writes.';

alter table public.website_menu_choices enable row level security;
alter table public.website_settings enable row level security;
