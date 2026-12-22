"use client";

import { useEffect, useRef, type RefObject } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { formatMenuPrice } from "@/features/order/lib/price";
import { brand, motion, radius, shadow } from "@/theme/brand";
import { isSceneFrame } from "../drinkArt";
import { isLivePhoto } from "../livePhoto";
import type { Lang } from "../types";
import { RailArrow, useRailOverflow } from "./ScrollArrows";

/**
 * The two horizontal rails that navigate the board: which part of the menu, and
 * which drink within it.
 *
 * Both keep the chosen entry scrolled into view whenever it changes from
 * elsewhere — swiping the stage moves the drink rail, and switching section
 * resets it — because a selected thing off-screen reads as no selection at all.
 */

function useKeepInView(
  activeIndex: number,
  scroller: RefObject<HTMLDivElement | null>,
) {
  const items = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    const target = items.current[activeIndex];
    const root = scroller.current;
    if (!target || !root) return;

    const left =
      target.offsetLeft - root.clientWidth / 2 + target.clientWidth / 2;
    root.scrollTo({
      left: Math.max(0, left),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [activeIndex, scroller]);

  return items;
}

const RAIL_SX = {
  display: "flex",
  gap: 1,
  overflowX: "auto",
  scrollSnapType: "x proximity",
  scrollbarWidth: "none" as const,
  "&::-webkit-scrollbar": { display: "none" },
};

/**
 * The parts of the chosen half of the menu — Coffee · Speciality · Smoothies ·
 * Cold Drinks, or Bakery · Food. On a phone they share one line: the pills
 * split the width between them, and only when the labels can't fit (a very
 * narrow screen) does the line scroll. Wider, the row centres.
 */
export function SectionRail<T extends string>({
  label,
  sections,
  value,
  onChange,
}: {
  label: string;
  sections: Array<{ id: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const items = useKeepInView(
    sections.findIndex((section) => section.id === value),
    scroller,
  );

  return (
    <Box
      ref={scroller}
      role="tablist"
      aria-label={label}
      sx={{
        ...RAIL_SX,
        // One part on its own (Coffee Bags) only repeats the switch above it,
        // so a phone keeps the space for the photo.
        ...(sections.length < 2 && {
          "@media (max-width: 599.95px)": { height: 12, py: 0, visibility: "hidden" },
        }),
        position: "relative",
        justifyContent: "safe center",
        gap: { xs: 0.75, sm: 1 },
        px: { xs: 2, sm: 3 },
        py: 1.5,
      }}
    >
      {sections.map((section, index) => {
        const selected = section.id === value;
        return (
          <Box
            key={section.id}
            ref={(node: HTMLElement | null) => {
              items.current[index] = node;
            }}
            component="button"
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(section.id)}
            sx={{
              flex: { xs: "1 0 auto", sm: "0 0 auto" },
              // So a group of two doesn't stretch into two wide bars.
              maxWidth: { xs: 132, sm: "none" },
              px: { xs: 1, sm: 2.25 },
              py: 1,
              border: "1px solid",
              borderColor: selected ? "transparent" : brand.ink12,
              borderRadius: radius.pill,
              backgroundColor: selected ? brand.ink : brand.white,
              color: selected ? brand.cream : brand.ink70,
              boxShadow: selected ? shadow.soft : "none",
              cursor: "pointer",
              fontFamily: "inherit",
              fontSize: "0.8125rem",
              fontWeight: 500,
              whiteSpace: "nowrap",
              transition: `background-color ${motion.fast} ${motion.easeStandard}, color ${motion.fast} ${motion.easeStandard}`,
            }}
          >
            {section.label}
          </Box>
        );
      })}
    </Box>
  );
}

export interface RailDrink {
  id: string;
  name: string;
  thumb: string | null;
  fromCents: number | undefined;
  soldOut: boolean;
}

/**
 * The drinks in the current section, as thumbnails.
 *
 * This is the same selection the stage swipe makes, offered as a list — a
 * customer who knows they want the cortado should not have to swipe past eight
 * drinks to reach it.
 */
export function DrinkRail({
  label,
  drinks,
  activeIndex,
  onSelect,
  lang,
  soldOutLabel,
  scrollBackLabel,
  scrollAheadLabel,
}: {
  label: string;
  drinks: RailDrink[];
  activeIndex: number;
  onSelect: (index: number) => void;
  lang: Lang;
  soldOutLabel: string;
  scrollBackLabel: string;
  scrollAheadLabel: string;
}) {
  const { scroller, overflow, page } = useRailOverflow(drinks);
  const items = useKeepInView(activeIndex, scroller);

  return (
    <Box sx={{ position: "relative" }}>
      <Box
        ref={scroller}
        role="listbox"
        aria-label={label}
        sx={{
          ...RAIL_SX,
          px: { xs: 2.5, sm: 3 },
          pb: 0.5,
          pt: { xs: 0.5, md: 1.5 },
          justifyContent: { md: "safe center" },
        }}
      >
        {drinks.map((drink, index) => {
          const selected = index === activeIndex;
          return (
            <Box
              key={drink.id}
              ref={(node: HTMLElement | null) => {
                items.current[index] = node;
              }}
              component="button"
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => onSelect(index)}
              sx={{
                scrollSnapAlign: "center",
                flex: "0 0 auto",
                width: 88,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 0.5,
                p: 0.75,
                border: "1px solid",
                // Plain white chips with a hairline; the chosen one lifts.
                borderColor: selected ? "transparent" : brand.ink06,
                borderRadius: `${radius.lg}px`,
                // No backdrop-filter: it would isolate the multiply-blended
                // thumbnail from the wash and leave a white box in the chip.
                backgroundColor: brand.white,
                boxShadow: selected ? shadow.lift : "none",
                transform: selected ? "translateY(-3px)" : "none",
                opacity: drink.soldOut ? 0.45 : 1,
                cursor: "pointer",
                fontFamily: "inherit",
                transition: `background-color ${motion.fast} ${motion.easeStandard}, box-shadow ${motion.base} ${motion.easeOutSoft}, transform ${motion.base} ${motion.easeOutSoft}`,
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                  transform: "none",
                },
              }}
            >
              {/* Whole photographs (Square's, and the site's scene shots) fill
                  the tile; only the site's cut-out cups sit inside it,
                  blended into the white. */}
              <Box
                aria-hidden
                sx={{
                  width: { xs: 58, md: 68 },
                  height: { xs: 58, md: 68 },
                  backgroundImage: drink.thumb ? `url(${drink.thumb})` : "none",
                  backgroundColor: drink.thumb
                    ? "transparent"
                    : brand.limewashTint,
                  borderRadius:
                    fillsTile(drink.thumb) || !drink.thumb
                      ? `${radius.md}px`
                      : 0,
                  backgroundSize: fillsTile(drink.thumb) ? "cover" : "contain",
                  backgroundPosition: fillsTile(drink.thumb)
                    ? "center"
                    : "center bottom",
                  backgroundRepeat: "no-repeat",
                  mixBlendMode:
                    drink.thumb && !fillsTile(drink.thumb)
                      ? "multiply"
                      : "normal",
                }}
              />
              <Typography
                translate="no"
                component="span"
                sx={{
                  // Fixed two-line box: a "Cortado Doble" must not stand taller
                  // than a "Latte" and push its own price out of the rail.
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "2.4em",
                  fontSize: "0.6875rem",
                  lineHeight: 1.2,
                  fontWeight: selected ? 500 : 400,
                  color: brand.ink,
                  textAlign: "center",
                }}
              >
                {drink.name}
              </Typography>
              <Typography
                component="span"
                sx={{
                  fontSize: "0.625rem",
                  color: brand.ink45,
                  whiteSpace: "nowrap",
                }}
              >
                {drink.soldOut
                  ? soldOutLabel
                  : drink.fromCents !== undefined
                    ? formatMenuPrice(drink.fromCents, lang)
                    : "·"}
              </Typography>
            </Box>
          );
        })}
      </Box>

      {/* The scroll affordance: a rail longer than the screen says so. */}
      <RailArrow
        side="left"
        label={scrollBackLabel}
        visible={overflow.back}
        onClick={() => page(-1)}
      />
      <RailArrow
        side="right"
        label={scrollAheadLabel}
        visible={overflow.ahead}
        onClick={() => page(1)}
      />
    </Box>
  );
}

/** A whole photograph, which fills its tile, rather than a cut-out cup. */
function fillsTile(src: string | null): boolean {
  return isSceneFrame(src) || isLivePhoto(src);
}
