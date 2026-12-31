"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import LocalCafeOutlinedIcon from "@mui/icons-material/LocalCafeOutlined";
import AcUnitRoundedIcon from "@mui/icons-material/AcUnitRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import BakeryDiningOutlinedIcon from "@mui/icons-material/BakeryDiningOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import LocalFireDepartmentOutlinedIcon from "@mui/icons-material/LocalFireDepartmentOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import SpaOutlinedIcon from "@mui/icons-material/SpaOutlined";
import TipsAndUpdatesOutlinedIcon from "@mui/icons-material/TipsAndUpdatesOutlined";
import { visuallyHidden } from "@mui/utils";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useViewItem } from "@/features/analytics/client/ViewItem";
import { euros } from "@/features/analytics/events";
import { useCartContext } from "@/features/order/client/CartProvider";
import { formatEuros, formatMenuPrice } from "@/features/order/lib/price";
import { PREP_TIME_MIN } from "@/features/order/lib/pickupTimes";
import { normalizeName } from "@/features/shop/retail";
import { brand, motion, radius, shadow } from "@/theme/brand";
import { HEADER_HEIGHT } from "@/theme/layout";
import {
  availableTemps,
  composePrice,
  initialChoice,
  resolveOptions,
  stillToChoose,
  serveIsPriced,
  serveNote,
  tempIsChoice,
  toCartLine,
  withDefaults,
} from "../compose";
import { displayNameFor, framesToPreload } from "../drinkArt";
import { livePhotosToPreload, photoFor, THUMB_WIDTH } from "../livePhoto";
import { inOrderPageOrder, websiteDrinks } from "../agentMenu";
import { GROUPS, SECTIONS, groupOf } from "../drinks";
import { indexPriceBook, lowestCents, type PricedItem, type PriceBook } from "../priceBook";
import { paletteForDrink } from "../palette";
import { coffeeFacts, type CoffeeFact, type CoffeeFactKind } from "../coffeeFacts";
import type { Drink, DrinkChoice, MenuGroup, Section } from "../types";
import { DrinkStage, type StagePanel } from "./DrinkStage";
import { ComingSoonRail, MixRail, OptionRail, PairRail } from "./OptionRail";
import { DrinkRail, SectionRail, type RailDrink } from "./Rails";
import { SegmentedChoice, type SegmentOption } from "./SegmentedChoice";
import { CanIcon, ToggleChip } from "./ToggleChip";

/**
 * The menu, as one screen you build a drink on.
 *
 * The old board was a grid of cards that opened a dialog. This is the opposite
 * shape: the drink is always on screen at full size, and every choice — hot or
 * iced, the vessel, the milk, the syrup — changes the photograph in front of
 * you rather than a line of text in a modal. Choosing caramel does not tick a
 * box; it turns the cup into a caramel latte, because the café shot one.
 *
 * Three sources feed it and they are deliberately separate. Which items are on
 * the menu is the Business Agent's to say (features/menu/agentMenu). How they
 * look and read ships with the site (features/menu/drinks, and the photography
 * under public/media/drinks). What they *cost* comes from Square, through a
 * price book the page is handed already resolved — see server/square/
 * priceCache. Nothing here fetches on mount, and nothing renders a Square CDN
 * URL.
 */
export function MenuStudio({ priceBook }: { priceBook: PriceBook }) {
  const { t, lang } = useLanguage();
  const labels = t.menuPage.studio;
  const cart = useCartContext();

  const prices = useMemo(() => indexPriceBook(priceBook), [priceBook]);
  const itemFor = useCallback(
    (squareName: string) => prices.get(normalizeName(squareName)),
    [prices],
  );

  /** Every entry on the board: what the Business Agent lists, dressed by drinks.ts where it can be. */
  const board = useMemo(() => websiteDrinks(priceBook), [priceBook]);
  /** Sections with something in them; one the agent has emptied leaves the crumb trail. */
  const filled = useMemo(
    () => new Set(board.map((entry) => entry.section)),
    [board],
  );

  const [chosenSection, setSection] = useState<Section>("coffee");
  const section: Section = filled.has(chosenSection)
    ? chosenSection
    : (SECTIONS.find((entry) => filled.has(entry.id))?.id ?? chosenSection);
  /**
   * The drink on the stage, by id: a position would point at another drink
   * when prices arrive and reorder the section. Null is the section's first.
   */
  const [chosenDrink, setChosenDrink] = useState<string | null>(null);
  /**
   * Every drink keeps the build you gave it. Coming back to the latte you were
   * halfway through configuring and finding it reset to whole milk would make
   * the swipe feel destructive, which is the opposite of what it is for.
   */
  const [choices, setChoices] = useState<Record<string, DrinkChoice>>({});
  const [justAdded, setJustAdded] = useState(false);

  const sectionDrinks = useMemo(
    () =>
      inOrderPageOrder(
        board.filter((entry) => entry.section === section),
        prices,
      ),
    [board, section, prices],
  );
  const index = Math.max(
    0,
    sectionDrinks.findIndex((entry) => entry.id === chosenDrink),
  );
  const drink = sectionDrinks[index];
  const item = drink ? itemFor(drink.square) : undefined;

  const choiceFor = useCallback(
    (drinkId: string) => {
      const found = board.find((entry) => entry.id === drinkId);
      if (!found) return null;
      const saved = choices[drinkId];
      return saved
        ? withDefaults(found, itemFor(found.square), saved)
        : initialChoice(found, itemFor(found.square));
    },
    [board, choices, itemFor],
  );

  const choice = drink ? choiceFor(drink.id) : null;

  const update = useCallback((next: DrinkChoice) => {
    setChoices((previous) => ({ ...previous, [next.drinkId]: next }));
    // Building a drink picks it, even the one the section opened on.
    setChosenDrink(next.drinkId);
    setJustAdded(false);
  }, []);

  // ── Derived: what the stage shows and what it costs ───────────────────────

  const temps = drink ? availableTemps(drink, item) : [];
  // Square's photo when it has one (it changes with the price), else ours.
  const artSrc = drink && choice ? photoFor(drink, item, choice) : null;
  const price = drink && choice ? composePrice(drink, item, choice) : null;
  const options = drink ? resolveOptions(drink, item) : [];
  const optionByName = new Map(
    options.map((entry) => [entry.ref.square, entry]),
  );
  const name = drink && choice ? displayNameFor(drink, choice)[lang] : "";
  useViewItem(
    drink && name ? { item_id: item?.id ?? drink.id, item_name: name, item_category: "drink", price: euros(lowestCents(item) ?? 0), quantity: 1 } : null,
  );

  /**
   * Warm every frame this drink can switch to. Without it the first press of
   * Hot/Iced shows a blank cup for a beat — on the one control the screen is
   * built around — because the file has not been asked for yet.
   */
  useEffect(() => {
    if (!drink) return;
    const frames = [
      // A made drink (it has a temperature) shows our own takeaway/can shots,
      // so Square's mug photos are not worth fetching for it.
      ...(temps.length > 0 ? [] : livePhotosToPreload(item)),
      ...framesToPreload(drink, temps),
    ];
    const images = frames.map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });
    return () => {
      for (const img of images) img.src = "";
    };
    // `temps` is derived from drink + prices and is stable across renders of
    // the same drink; keying on the id keeps this to one run per selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drink?.id]);

  const panels: StagePanel[] = useMemo(
    () =>
      sectionDrinks.map((entry) => {
        const entryChoice = choiceFor(entry.id);
        return {
          id: entry.id,
          src: entryChoice
            ? photoFor(entry, itemFor(entry.square), entryChoice)
            : null,
          name: (entryChoice ? displayNameFor(entry, entryChoice) : entry.name)[
            lang
          ],
          alt: labels.photoAlt
            .replace("{drink}", entry.name[lang])
            .replace("{serve}", labels[entryChoice?.serve ?? "takeaway"]),
          palette: paletteForDrink(entry),
          hasAside: Object.values(
            serveChoices(entry, itemFor(entry.square)),
          ).some(Boolean),
        };
      }),
    [sectionDrinks, choiceFor, itemFor, labels, lang],
  );

  const railDrinks: RailDrink[] = useMemo(
    () =>
      sectionDrinks.map((entry) => {
        const entryItem = itemFor(entry.square);
        const entryChoice = choiceFor(entry.id);
        return {
          id: entry.id,
          name: entry.name[lang],
          // The thumbnail follows the choice made for that drink, so the rail
          // matches the stage.
          thumb: entryChoice
            ? photoFor(entry, entryItem, entryChoice, THUMB_WIDTH)
            : null,
          fromCents: lowestCents(entryItem),
          soldOut: entryItem?.soldOut ?? false,
        };
      }),
    [sectionDrinks, itemFor, choiceFor, lang],
  );

  const changeSection = useCallback((next: Section) => {
    setSection(next);
    setChosenDrink(null);
    setJustAdded(false);
  }, []);

  /**
   * The group is not its own state: it is read off the section, so the two can
   * never disagree. Switching group lands on that group's first section.
   */
  const group = groupOf(section);
  const changeGroup = useCallback(
    (next: MenuGroup) => {
      const first = GROUPS.find((entry) => entry.id === next)?.sections.find(
        (id) => filled.has(id),
      );
      if (first) changeSection(first);
    },
    [changeSection, filled],
  );

  const selectDrink = useCallback(
    (next: number) => {
      setChosenDrink(sectionDrinks[next]?.id ?? null);
      setJustAdded(false);
    },
    [sectionDrinks],
  );

  // ── Adding to the order ───────────────────────────────────────────────────

  const addTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(addTimer.current), []);

  const add = () => {
    if (!drink || !choice) return;
    const line = toCartLine(drink, item, choice, lang, artSrc);
    if (!line) return;
    cart.addLine(line);
    setJustAdded(true);
    clearTimeout(addTimer.current);
    addTimer.current = setTimeout(() => setJustAdded(false), 2200);
  };

  if (!drink || !choice) return null;

  const toChoose = stillToChoose(drink, item, choice);
  const canAdd = price?.variationId !== undefined && !price.soldOut && toChoose === 0;
  const totalCents =
    price?.unitCents !== undefined
      ? price.unitCents * choice.quantity
      : undefined;
  const palette = paletteForDrink(drink);
  const note = serveNote(drink, choice, lang);
  const bagFacts =
    drink.section === "bags" ? coffeeFacts(drink.description[lang]) : null;

  /** Hot by default; "Iced" is a switch when Square sells both. */
  const { iced: icedIsChoice, can: canIsChoice } = serveChoices(drink, item);
  const hasServeToggles = icedIsChoice || canIsChoice;
  /** The Iced and can switches: stacked beside the photo on a phone, in the sheet on a laptop. */
  const serveToggles = (compact: boolean) => (
    <Box
      role="group"
      aria-label={labels.serveLabel}
      sx={{
        display: "grid",
        gridTemplateColumns:
          !compact && icedIsChoice && canIsChoice ? "1fr 1fr" : "1fr",
        gap: compact ? 1 : 1.25,
        maxWidth: compact || (icedIsChoice && canIsChoice) ? "none" : 300,
        mx: "auto",
        mb: compact ? 0 : 1.5,
      }}
    >
      {icedIsChoice && (
        <ToggleChip
          compact={compact}
          label={labels.iced}
          icon={<AcUnitRoundedIcon />}
          checked={choice.temp === "iced"}
          accent={palette.accent}
          onChange={(on) =>
            update({
              ...choice,
              temp: on ? "iced" : "hot",
              serve: on ? choice.serve : "takeaway",
            })
          }
        />
      )}
      {canIsChoice && (
        <ToggleChip
          compact={compact}
          label={labels.can}
          icon={<CanIcon />}
          checked={choice.serve === "can"}
          accent={palette.accent}
          onChange={(on) =>
            update({
              ...choice,
              serve: on ? "can" : "takeaway",
              temp: on && temps.includes("iced") ? "iced" : choice.temp,
            })
          }
        />
      )}
    </Box>
  );

  const groupOptions: SegmentOption<MenuGroup>[] = GROUPS.filter((entry) =>
    entry.sections.some((id) => filled.has(id)),
  ).map((entry) => ({
    value: entry.id,
    label: entry.label[lang],
    icon: GROUP_ICONS[entry.id],
  }));

  /**
   * What each "pick one" row costs, shown only when they differ — five
   * tostadas at one price would just be the same number five times.
   */
  const pickCents =
    drink.variations.by === "pick"
      ? drink.variations.picks.map(
          (pick) =>
            item?.variations.find((variation) => variation.name === pick.square)
              ?.cents,
        )
      : [];
  const picksDiffer =
    new Set(pickCents.filter((cents) => cents !== undefined)).size > 1;

  const groupSections =
    GROUPS.find((entry) => entry.id === group)?.sections.flatMap((id) => {
      const found = SECTIONS.find((entry) => entry.id === id);
      return found && filled.has(found.id)
        ? [{ id: found.id, label: found.label[lang] }]
        : [];
    }) ?? [];

  return (
    <Box
      component="section"
      sx={{
        pb: { xs: 13, md: 10 },
        // Laptop: the drink on the left, every decision on the right, the way
        // a product page reads. The phone keeps the single column.
        display: { md: "grid" },
        gridTemplateColumns: { md: "minmax(0, 1.05fr) minmax(0, 0.95fr)" },
        columnGap: { md: 4 },
        rowGap: { md: 2 },
        alignItems: { md: "start" },
        maxWidth: { md: 1200 },
        mx: { md: "auto" },
        px: { md: 3 },
      }}
    >
      {/* The heading stays for screen readers; on screen the crumb trail is
          the opening move, with nothing above it. */}
      <Typography variant="h1" sx={visuallyHidden}>
        {labels.eyebrow}
      </Typography>

      {/* The crumb trail: drinks or food first, then which part of that half.
          Both rows centred, the second changing with the first. */}
      <Box sx={{ gridColumn: { md: "1 / -1" }, pt: { xs: 1, md: 1.5 } }}>
        <Box sx={{ width: "fit-content", mx: "auto", px: 2.5 }}>
          <SegmentedChoice
            label={labels.groupLabel}
            value={group}
            options={groupOptions}
            onChange={changeGroup}
            size="sm"
          />
        </Box>
        <SectionRail
          label={labels.sectionLabel}
          value={section}
          onChange={changeSection}
          sections={groupSections}
        />
      </Box>

      {/* The drink band: title, stage and rail, on plain white so each
          photo shows exactly as shot — no tinted panel behind it. */}
      <Box
        sx={{
          backgroundColor: brand.white,
          pt: { xs: 1.5, md: 2.5 },
          pb: { xs: 7, md: 3 },
          // On a laptop the band is a rounded panel that keeps the drink in
          // view while the options on the right scroll.
          gridColumn: { md: "1" },
          borderRadius: { md: "32px" },
          overflow: { md: "hidden" },
          position: { md: "sticky" },
          // Clear of the pinned banner + header.
          top: { md: HEADER_HEIGHT.md },
          // Sized to the window, not to its contents: title, cup and rail are
          // stacked in a column and the cup takes whatever height is left, so
          // on a laptop the whole drink fits on screen instead of being cut
          // off at the fold and reading as "zoomed in".
          display: { md: "flex" },
          flexDirection: { md: "column" },
          // Header, the two crumb rows above (~112px) and a little air: the
          // whole panel, rail included, is on the first screen.
          height: { md: `calc(100dvh - ${HEADER_HEIGHT.md + 112 + 24}px)` },
          // A floor high enough that the photo is never a postage stamp: on
          // a short laptop window the old 340px left the picture ~85px tall
          // after the title and rail. Below this the page scrolls instead.
          minHeight: { md: 520 },
          maxHeight: { md: 780 },
        }}
      >
        <Container
          maxWidth="sm"
          sx={{ position: "relative", zIndex: 1, textAlign: "center" }}
        >
          <Typography
            variant="h2"
            translate="no"
            sx={{
              fontSize: {
                xs: "clamp(2.1rem, 7.5vw, 3.2rem)",
                md: "clamp(1.9rem, min(4vw, 6vh), 3.2rem)",
              },
              lineHeight: 1.02,
            }}
          >
            {name}
          </Typography>
        </Container>

        <DrinkStage
          panels={panels}
          activeIndex={index}
          onActiveChange={selectDrink}
          emptyLabel={labels.photoSoon}
          prevLabel={labels.prevDrink}
          nextLabel={labels.nextDrink}
          aside={hasServeToggles ? serveToggles(true) : undefined}
        />

        <DrinkRail
          label={labels.drinkLabel}
          drinks={railDrinks}
          activeIndex={index}
          onSelect={selectDrink}
          lang={lang}
          soldOutLabel={labels.soldOut}
          scrollBackLabel={labels.scrollBack}
          scrollAheadLabel={labels.scrollAhead}
        />
      </Box>

      {/* The right-hand column on a laptop: the sheet, then the order bar
          straight under it — never a screen further down, below the photo. */}
      <Box sx={{ gridColumn: { md: "2" }, minWidth: 0 }}>
        {/* The sheet: everything decidable, on a white card drawn up over the
          wash — the app-like bottom sheet, without the app. */}
        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            maxWidth: { xs: 640, md: "none" },
            mx: { xs: "auto", md: 0 },
            mt: { xs: -4.5, md: 0 },
            px: { xs: 2.5, sm: 4 },
            pt: 4,
            pb: 4.5,
            backgroundColor: brand.white,
            borderRadius: { xs: "28px 28px 0 0", sm: "32px" },
            boxShadow: shadow.soft,
          }}
        >
          {/* A coffee bag's copy is a list of facts (roast, origin, notes):
            shown as labelled rows, so it can be scanned, not read. */}
          {bagFacts && (
            <BagFacts
              facts={bagFacts}
              labels={labels.bagFacts}
              accent={palette.accent}
            />
          )}

          {/* Coffee, the fridge and the bakery show no description: name,
            options, price (the user's call, 2026-12-22). */}
          {!QUIET_SECTIONS.has(drink.section) && !bagFacts && drink.description[lang] && (
            <Typography
              color="text.secondary"
              sx={{ maxWidth: "38ch", mx: "auto", textAlign: "center", mb: 3 }}
            >
              {drink.description[lang]}
            </Typography>
          )}

          {/* Every drink comes in a takeaway cup; iced and a can are the two
            things to switch on (on a phone they sit beside the photo). A can is always iced, so switching the can on
            ices the drink, and switching ice off takes it out of the can. */}
          {hasServeToggles && (
            <Box sx={{ display: { xs: "none", md: "block" } }}>
              {serveToggles(false)}
            </Box>
          )}

          {/* A can is the same drink at the same price, so say so rather than
            letting the vessel read as an upsell. */}
          {choice.serve === "can" && !serveIsPriced(drink) && (
            <Typography
              sx={{
                fontSize: "0.75rem",
                color: brand.ink45,
                textAlign: "center",
                mb: 2,
              }}
            >
              {labels.canNote}
            </Typography>
          )}

          {/* One of several (the tostadas, the soft drinks): a list, top to
            bottom, every choice on screen at once — nothing to scroll sideways
            to find. Same rows as the milk and syrup lists below. */}
          {drink.variations.by === "pick" && (
            <Box sx={{ mb: 2.5, mt: 2 }}>
              <Typography
                variant="h6"
                component="h3"
                sx={{ color: palette.accent, mb: 0.5 }}
              >
                {drink.variations.label[lang]}
              </Typography>
              <Box role="radiogroup" aria-label={drink.variations.label[lang]}>
                {drink.variations.picks.map((pick, pickIndex) => {
                  const selected = choice.pickId === pick.id;
                  const cents = pickCents[pickIndex];
                  return (
                    <Box
                      key={pick.id}
                      component="button"
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => update({ ...choice, pickId: pick.id })}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        width: "100%",
                        px: 0.5,
                        py: 1.4,
                        border: 0,
                        borderBottom: `1px solid ${brand.ink06}`,
                        background: "none",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        textAlign: "left",
                        transition: `background-color ${motion.fast} linear`,
                        "@media (hover: hover)": {
                          "&:hover": { backgroundColor: brand.ink06 },
                        },
                      }}
                    >
                      {/* The ring: empty when open, filled with a check when chosen. */}
                      <Box
                        aria-hidden
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 22,
                          height: 22,
                          flexShrink: 0,
                          borderRadius: "50%",
                          border: selected
                            ? "none"
                            : `1.5px solid ${brand.ink12}`,
                          backgroundColor: selected
                            ? palette.accent
                            : "transparent",
                          color: brand.white,
                          transition: `background-color ${motion.fast} ${motion.easeStandard}`,
                        }}
                      >
                        {selected && (
                          <CheckRoundedIcon sx={{ fontSize: "0.95rem" }} />
                        )}
                      </Box>
                      <Typography
                        component="span"
                        sx={{
                          flexGrow: 1,
                          fontSize: "0.9375rem",
                          fontWeight: selected ? 500 : 400,
                          color: brand.ink,
                        }}
                      >
                        {pick.name[lang]}
                      </Typography>
                      {picksDiffer && cents !== undefined && (
                        <Typography
                          component="span"
                          sx={{ fontSize: "0.8125rem", color: brand.ink45 }}
                        >
                          {formatEuros(cents, lang)}
                        </Typography>
                      )}
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}

          {drink.mix && (
            <MixRail
              mix={drink.mix}
              choice={choice}
              onChange={(mix) => update({ ...choice, mix })}
              lang={lang}
              accent={palette.accent}
              moreLabel={labels.oneMore}
              fewerLabel={labels.oneFewer}
            />
          )}

          {drink.options.length > 0 && <Box sx={{ mt: 3.5 }} />}

          {/* Every rail, open by default, in the order a barista builds the
            drink. A rail Square has no priced list for simply does not render;
            one marked coming-soon renders as a statement instead of a choice.
            Keyed per drink so an opened syrup set closes again when the drink
            underneath it changes. */}
          {drink.options.map((optionRef) => {
            if (optionRef.comingSoon) {
              return (
                <ComingSoonRail
                  key={`${drink.id}:${optionRef.square}`}
                  option={optionRef}
                  lang={lang}
                  accent={palette.accent}
                  soonLabel={labels.comingSoon}
                />
              );
            }
            const resolved = optionByName.get(optionRef.square);
            if (!resolved) return null;
            if (optionRef.pair) {
              return (
                <PairRail
                  key={`${drink.id}:${resolved.group.id}`}
                  option={{ ...optionRef, pair: optionRef.pair }}
                  group={resolved.group}
                  chosen={choice.options[optionRef.square] ?? []}
                  onChange={(next) =>
                    update({
                      ...choice,
                      options: { ...choice.options, [optionRef.square]: next },
                    })
                  }
                  lang={lang}
                  accent={palette.accent}
                />
              );
            }
            return (
              <OptionRail
                key={`${drink.id}:${resolved.group.id}`}
                option={optionRef}
                group={resolved.group}
                chosen={choice.options[optionRef.square] ?? []}
                onChange={(next) =>
                  update({
                    ...choice,
                    options: { ...choice.options, [optionRef.square]: next },
                  })
                }
                lang={lang}
                accent={palette.accent}
                moreLabel={labels.showMore}
                lessLabel={labels.showLess}
              />
            );
          })}

          {/* Price and timing, side by side — the two facts a customer checks
            before pressing the button. */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 1.25,
              mt: 3.5,
            }}
          >
            <StatTile
              id="price"
              icon={<LocalCafeOutlinedIcon fontSize="small" />}
              label={labels.price}
              value={
                price?.unitCents !== undefined
                  ? formatMenuPrice(price.unitCents, lang)
                  : labels.priceUnknown
              }
              muted={price?.unitCents === undefined}
            />
            <StatTile
              id="ready"
              icon={<AccessTimeRoundedIcon fontSize="small" />}
              label={labels.ready}
              value={labels.readyMinutes.replace("{min}", String(PREP_TIME_MIN))}
            />
          </Box>

          {priceBook.stale && priceBook.items.length > 0 && (
            <Typography
              sx={{ fontSize: "0.6875rem", color: brand.ink45, mt: 1.5 }}
            >
              {labels.stalePrices.replace("{day}", priceBook.day)}
            </Typography>
          )}
        </Box>

        {/* The order bar, a glass pill that is always on screen. On a phone
          it floats at the bottom edge, slim enough that the row of drinks
          shows above it; on a laptop it sits right under the
          sheet and sticks to the bottom of the window when a long list of
          options runs past it, so "Add to order" is never out of sight. */}
        <Box
          sx={{
            position: { xs: "fixed", md: "sticky" },
            left: { xs: 12, md: "auto" },
            right: { xs: 12, md: "auto" },
            bottom: {
              xs: "calc(env(safe-area-inset-bottom, 0px) + 8px)",
              md: 16,
            },
            zIndex: 10,
            maxWidth: { xs: 640, md: "none" },
            mx: { sm: "auto", md: 0 },
            mt: { md: 2 },
            p: { xs: 0.75, md: 1.25 },
            borderRadius: { xs: "28px", md: "26px" },
            backgroundColor: "rgba(255, 255, 255, 0.92)",
            backdropFilter: "blur(14px)",
            border: "1px solid rgba(255,255,255,0.7)",
            boxShadow: shadow.lift,
          }}
        >
          <Container maxWidth="sm" disableGutters>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
              <QuantityStepper
                label={labels.quantityLabel}
                value={choice.quantity}
                onChange={(quantity) => update({ ...choice, quantity })}
              />
              <Button
                variant="contained"
                size="large"
                fullWidth
                disabled={!canAdd}
                onClick={add}
                sx={{
                  flexGrow: 1,
                  py: { xs: 0, md: 1.75 },
                  minHeight: 44,
                  // The price stays beside the words on a narrow phone.
                  px: { xs: 1, sm: 3 },
                  whiteSpace: "nowrap",
                  // The very narrowest have no room for one line in Spanish.
                  "@media (max-width: 359.95px)": { whiteSpace: "normal" },
                  boxShadow: `0 10px 28px ${brand.rosePink}66`,
                  "&.Mui-disabled": { boxShadow: "none" },
                  "&:hover": { boxShadow: `0 12px 32px ${brand.rosePink}88` },
                }}
              >
                {price?.soldOut
                  ? labels.soldOut
                  : toChoose > 0
                    ? labels.chooseMore.replace("{n}", String(toChoose))
                    : justAdded
                    ? labels.added
                    : totalCents !== undefined
                      ? `${labels.add} · ${formatEuros(totalCents, lang)}`
                      : labels.add}
              </Button>
            </Box>
            {note && (
              <Typography
                sx={{
                  fontSize: "0.6875rem",
                  color: brand.ink45,
                  textAlign: "center",
                  mt: 0.75,
                  // On a phone the title and the switches are right above it.
                  display: { xs: "none", md: "block" },
                }}
              >
                {name} · {note}
              </Typography>
            )}
          </Container>
        </Box>
      </Box>
    </Box>
  );
}

/** Which of the two switches a drink has today. */
function serveChoices(drink: Drink, item: PricedItem | undefined) {
  const iced = availableTemps(drink, item).includes("iced");
  return {
    iced: iced && tempIsChoice(drink, item),
    // Only an iced drink goes in a can, so the can needs iced on the menu today.
    can: iced && drink.serves.includes("can"),
  };
}

/** Sections whose items need no words under the name. */
const QUIET_SECTIONS: ReadonlySet<Section> = new Set(["coffee", "cold", "bakery"]);

const GROUP_ICONS: Record<MenuGroup, React.ReactNode> = {
  drinks: <LocalCafeOutlinedIcon />,
  food: <BakeryDiningOutlinedIcon />,
  bags: <ShoppingBagOutlinedIcon />,
};

const FACT_ICONS: Record<CoffeeFactKind, React.ReactNode> = {
  size: <ShoppingBagOutlinedIcon fontSize="small" />,
  roast: <LocalFireDepartmentOutlinedIcon fontSize="small" />,
  origin: <PlaceOutlinedIcon fontSize="small" />,
  notes: <SpaOutlinedIcon fontSize="small" />,
  tip: <TipsAndUpdatesOutlinedIcon fontSize="small" />,
};

/**
 * A coffee bag's facts as a list: an icon, a small label, the fact. A
 * description list, so a screen reader hears "Origin: Colombia (Tolima)".
 */
function BagFacts({
  facts,
  labels,
  accent,
}: {
  facts: CoffeeFact[];
  labels: Record<CoffeeFactKind | "label", string>;
  accent: string;
}) {
  return (
    <Box
      component="dl"
      aria-label={labels.label}
      data-bag-facts
      sx={{
        m: 0,
        mb: 3,
        px: { xs: 1.5, sm: 2 },
        py: 0.5,
        borderRadius: "20px",
        backgroundColor: brand.cream,
      }}
    >
      {facts.map((fact, index) => (
        <Box
          key={fact.kind}
          data-fact={fact.kind}
          sx={{
            position: "relative",
            minHeight: 32,
            py: 1.25,
            pl: "44px",
            borderTop:
              index === 0 ? "none" : `1px solid ${brand.limewashTint}`,
          }}
        >
          {/* The icon sits in the term, so the row stays a plain dt + dd. */}
          <Typography
            component="dt"
            variant="h6"
            sx={{ color: brand.ink45, mb: 0.25, pt: 0.125 }}
          >
            <Box
              component="span"
              aria-hidden
              sx={{
                position: "absolute",
                left: 0,
                top: 10,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 32,
                height: 32,
                borderRadius: "50%",
                backgroundColor: brand.white,
                color: accent,
              }}
            >
              {FACT_ICONS[fact.kind]}
            </Box>
            {labels[fact.kind]}
          </Typography>
          <Typography
            component="dd"
            sx={{
              m: 0,
              fontSize: "0.9375rem",
              lineHeight: 1.4,
              color: brand.ink,
            }}
          >
            {fact.text}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function StatTile({
  id,
  icon,
  label,
  value,
  muted = false,
}: {
  id: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <Box
      data-stat={id}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        px: 1.75,
        py: 1.5,
        borderRadius: "20px",
        backgroundColor: brand.cream,
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 36,
          height: 36,
          flexShrink: 0,
          borderRadius: "50%",
          backgroundColor: brand.white,
          color: brand.ink70,
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="h6"
          component="p"
          sx={{ color: brand.ink45, mb: 0.5 }}
        >
          {label}
        </Typography>
        <Typography
          sx={{
            fontSize: muted ? "0.875rem" : "1.375rem",
            fontWeight: 500,
            lineHeight: 1.1,
            color: muted ? brand.ink70 : brand.ink,
          }}
        >
          {value}
        </Typography>
      </Box>
    </Box>
  );
}

function QuantityStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <Box
      role="group"
      aria-label={label}
      sx={{
        display: "flex",
        alignItems: "center",
        flexShrink: 0,
        borderRadius: radius.pill,
        border: `1px solid ${brand.ink12}`,
        backgroundColor: brand.white,
      }}
    >
      <StepButton
        label="−"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
      >
        <RemoveRoundedIcon fontSize="small" />
      </StepButton>
      <Typography
        aria-live="polite"
        sx={{ minWidth: 20, textAlign: "center", fontWeight: 500 }}
      >
        {value}
      </Typography>
      <StepButton
        label="+"
        onClick={() => onChange(Math.min(20, value + 1))}
        disabled={value >= 20}
      >
        <AddRoundedIcon fontSize="small" />
      </StepButton>
    </Box>
  );
}

function StepButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <Box
      component="button"
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 42,
        height: { xs: 42, md: 46 },
        border: 0,
        background: "none",
        borderRadius: radius.pill,
        cursor: disabled ? "default" : "pointer",
        color: disabled ? brand.ink12 : brand.ink70,
      }}
    >
      {children}
    </Box>
  );
}
