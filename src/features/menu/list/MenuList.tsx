'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import { useLanguage } from '@/i18n/LanguageProvider';
import { localePath } from '@/i18n/config';
import { formatMenuPrice } from '@/features/order/lib/price';
import { brand, motion, radius, shadow } from '@/theme/brand';
import { HEADER_HEIGHT } from '@/theme/layout';
import { usePriceBook } from '../hooks/usePriceBook';
import type { PriceBook } from '../priceBook';
import type { Lang } from '../types';
import { buildMenuList, type ListCategory, type ListRow } from './menuList';

/** The category bar under the header, in px: it and the header both stay pinned. */
const NAV_HEIGHT = 60;
/** Air between the category bar and a category's title, once jumped to. */
const TITLE_GAP = 16;

/**
 * The height of the site's pinned banner + header, as drawn. HEADER_HEIGHT is
 * right on most screens, but the banner wraps to two lines on a narrow phone,
 * and the category bar has to sit exactly under whatever is there.
 */
function usePinnedHeight(): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const pinned = document.querySelector('body header')?.parentElement;
    if (!pinned) return;
    const measure = () => setHeight(Math.round(pinned.getBoundingClientRect().height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(pinned);
    return () => observer.disconnect();
  }, []);
  return height;
}

/** Below both bars: where a category's title lands, and when it counts as the one on screen. */
function titleLine(pinned: number | null): number {
  const header = pinned ?? (window.innerWidth >= 900 ? HEADER_HEIGHT.md : HEADER_HEIGHT.xs);
  return header + NAV_HEIGHT + TITLE_GAP;
}

/** The price columns share one width, so the numbers rule up down the page. */
const PRICE_COL = { xs: '3.6rem', sm: '4.25rem' };

/**
 * The menu, as a list: where the QR code on the receipts lands, so it is built
 * to be read on a phone in one thumb-scroll. Every category the café keeps in
 * the Business Agent, every item in it and today's price, from the same price
 * book as the drink studio (see ./menuList). A bar of categories stays pinned
 * under the header; ordering is one tap away, at the top and floating at the
 * bottom of a phone, and any line of the menu opens the studio on that item.
 */
export function MenuList({ initialPrices }: { initialPrices: PriceBook | null }) {
  const { t, lang } = useLanguage();
  const copy = t.menuList;
  const book = usePriceBook(initialPrices);
  const categories = useMemo(() => buildMenuList(book), [book]);
  const collect = localePath(lang, '/order/collect');
  const hasPrices = book.items.length > 0;

  const pinned = usePinnedHeight();
  const [active, setActive] = useState<string | null>(null);
  const activeId = active ?? categories[0]?.id ?? null;

  // ── Which category is on screen: the last whose title has passed the bars ──
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = titleLine(pinned) + 8;
      let current: string | null = categories[0]?.id ?? null;
      for (const category of categories) {
        const title = document.getElementById(category.id);
        if (title && title.getBoundingClientRect().top <= line) current = category.id;
      }
      // At the very bottom the last short category can never reach the top.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = categories[categories.length - 1]?.id ?? current;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [categories, pinned]);

  const jump = useCallback(
    (id: string) => {
      const title = document.getElementById(id);
      if (!title) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: title.getBoundingClientRect().top + window.scrollY - titleLine(pinned),
        behavior: reduced ? 'auto' : 'smooth',
      });
      window.history.replaceState(window.history.state, '', `#${id}`);
      setActive(id);
    },
    [pinned],
  );

  // ── The floating order button, once the one at the top has scrolled away ──
  const heroCta = useRef<HTMLDivElement>(null);
  const [heroCtaGone, setHeroCtaGone] = useState(false);
  useEffect(() => {
    const target = heroCta.current;
    if (!target) return;
    // Gone once it has passed under the pinned header, not only off the screen.
    const header = pinned ?? HEADER_HEIGHT.xs;
    const observer = new IntersectionObserver(
      ([entry]) => setHeroCtaGone(!entry.isIntersecting && entry.boundingClientRect.top < header),
      { rootMargin: `-${header}px 0px 0px 0px` },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [pinned]);

  return (
    <Box component="section" aria-labelledby="menu-title" sx={{ pb: { xs: 16, md: 12 } }}>
      {/* ── The top: the word, today's prices, and ordering ─────────────── */}
      <Box sx={{ maxWidth: 760, mx: 'auto', px: { xs: 2.5, sm: 3 }, pt: { xs: 4, md: 7 }, pb: { xs: 3, md: 4 } }}>
        <Typography id="menu-title" variant="h1" sx={{ fontSize: { xs: 'clamp(2.75rem, 13vw, 3.5rem)', md: '4.25rem' }, mb: 1 }}>
          {copy.title}
        </Typography>
        <Typography sx={{ color: brand.ink70, fontSize: { xs: '1.0625rem', md: '1.1875rem' }, mb: { xs: 3, md: 4 } }}>
          {copy.intro}
          {!hasPrices && ` ${copy.noPrices}`}
          {hasPrices && book.stale && ` ${t.menuPage.studio.stalePrices.replace('{day}', book.day)}`}
        </Typography>

        <Box
          ref={heroCta}
          data-testid="menu-order-card"
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'stretch', sm: 'center' },
            gap: { xs: 2, sm: 3 },
            p: { xs: 2.5, sm: 3 },
            borderRadius: `${radius.xl}px`,
            backgroundColor: brand.white,
            boxShadow: shadow.soft,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, flex: 1, minWidth: 0 }}>
            <Box
              aria-hidden
              sx={{
                flexShrink: 0,
                width: 44,
                height: 44,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                backgroundColor: brand.rosePinkTint,
                color: brand.rosePinkDeep,
              }}
            >
              <ShoppingBagOutlinedIcon />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600, fontSize: '1.0625rem', lineHeight: 1.35 }}>{copy.orderTitle}</Typography>
              <Typography sx={{ color: brand.ink70, fontSize: '0.9375rem', lineHeight: 1.5, mt: 0.25 }}>{copy.orderBody}</Typography>
            </Box>
          </Box>
          <Button
            component={Link}
            href={collect}
            variant="contained"
            endIcon={<ArrowForwardRoundedIcon />}
            data-testid="menu-order-cta"
            sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
          >
            {copy.orderCta}
          </Button>
        </Box>
      </Box>

      <CategoryBar categories={categories} activeId={activeId} lang={lang} label={copy.categoriesLabel} top={pinned} onJump={jump} />

      {/* ── The list ─────────────────────────────────────────────────────── */}
      <Box sx={{ maxWidth: 760, mx: 'auto', px: { xs: 2.5, sm: 3 } }}>
        {categories.map((category) => (
          <CategorySection key={category.id} category={category} lang={lang} collect={collect} pinned={pinned} />
        ))}

        <Typography sx={{ mt: { xs: 5, md: 6 }, color: brand.ink45, fontSize: '0.875rem', lineHeight: 1.6 }}>
          {copy.footnote}
        </Typography>
      </Box>

      {/* ── A phone's order button, floating, once the top one is gone ──── */}
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          justifyContent: 'center',
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          zIndex: 1050,
          pointerEvents: 'none',
          transition: `transform ${motion.base} ${motion.easeOutSoft}, opacity ${motion.base} ${motion.easeStandard}`,
          transform: heroCtaGone ? 'translateY(0)' : 'translateY(24px)',
          opacity: heroCtaGone ? 1 : 0,
        }}
      >
        <Button
          component={Link}
          href={collect}
          variant="contained"
          endIcon={<ArrowForwardRoundedIcon />}
          tabIndex={heroCtaGone ? 0 : -1}
          aria-hidden={!heroCtaGone}
          data-testid="menu-order-float"
          sx={{ pointerEvents: heroCtaGone ? 'auto' : 'none', boxShadow: shadow.lift, px: 4, py: 2 }}
        >
          {copy.orderCta}
        </Button>
      </Box>
    </Box>
  );
}

/**
 * The categories as a row of pills, pinned under the header. It follows the
 * reading — the category on screen is the filled pill, kept in view — and a
 * tap jumps to one. Plain anchors underneath, so it works before the script.
 */
function CategoryBar({
  categories,
  activeId,
  lang,
  label,
  top,
  onJump,
}: {
  categories: ListCategory[];
  activeId: string | null;
  lang: Lang;
  label: string;
  /** The pinned header's height as drawn; until measured, HEADER_HEIGHT. */
  top: number | null;
  onJump: (id: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = scroller.current;
    const pill = activeId ? root?.querySelector<HTMLElement>(`[data-category="${activeId}"]`) : null;
    if (!root || !pill) return;
    const left = pill.offsetLeft - (root.clientWidth - pill.offsetWidth) / 2;
    root.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [activeId]);

  return (
    <Box
      component="nav"
      aria-label={label}
      sx={{
        position: 'sticky',
        top: top ?? { xs: HEADER_HEIGHT.xs, md: HEADER_HEIGHT.md },
        zIndex: 1000,
        height: NAV_HEIGHT,
        display: 'flex',
        alignItems: 'center',
        backgroundColor: 'rgba(247, 236, 228, 0.92)',
        backdropFilter: 'blur(10px)',
        borderBottom: `1px solid ${brand.ink06}`,
      }}
    >
      <Box
        ref={scroller}
        sx={{
          width: '100%',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          // Fade the ends, so a row that runs off the screen says so.
          maskImage: 'linear-gradient(to right, transparent 0, #000 16px, #000 calc(100% - 16px), transparent 100%)',
        }}
      >
        <Box
          component="ul"
          sx={{ display: 'flex', gap: 1, listStyle: 'none', m: 0, py: 0, px: { xs: 2.5, sm: 3 }, width: 'max-content', mx: 'auto' }}
        >
          {categories.map((category) => {
            const current = category.id === activeId;
            return (
              <Box component="li" key={category.id}>
                <Box
                  component="a"
                  href={`#${category.id}`}
                  data-category={category.id}
                  aria-current={current ? 'true' : undefined}
                  onClick={(event: React.MouseEvent) => {
                    event.preventDefault();
                    onJump(category.id);
                  }}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    height: 36,
                    px: 2,
                    borderRadius: `${radius.pill}px`,
                    whiteSpace: 'nowrap',
                    fontSize: '0.9375rem',
                    fontWeight: 500,
                    textDecoration: 'none',
                    color: current ? brand.ink : brand.ink70,
                    backgroundColor: current ? brand.rosePink : 'transparent',
                    boxShadow: current ? 'none' : `inset 0 0 0 1px ${brand.ink12}`,
                    transition: `background-color ${motion.fast} ${motion.easeStandard}, color ${motion.fast} ${motion.easeStandard}`,
                    '&:hover': { color: brand.ink, backgroundColor: current ? brand.rosePink : brand.rosePinkTint },
                    '&:focus-visible': { outline: `2px solid ${brand.rosePinkDeep}`, outlineOffset: 2 },
                  }}
                >
                  {category.name[lang]}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}

function CategorySection({
  category,
  lang,
  collect,
  pinned,
}: {
  category: ListCategory;
  lang: Lang;
  collect: string;
  pinned: number | null;
}) {
  const { t } = useLanguage();
  const copy = t.menuList;
  // The title is the anchor (/order#bakery), so a jump lands it under the bars.
  const titleId = category.id;

  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      data-testid="menu-category"
      sx={{ pt: { xs: 4.5, md: 6 } }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 2,
          pb: 1.25,
          borderBottom: `2px solid ${brand.ink}`,
        }}
      >
        <Typography
          id={titleId}
          variant="h2"
          sx={{
            fontSize: { xs: '1.625rem', md: '2rem' },
            letterSpacing: '-0.025em',
            scrollMarginTop: pinned
              ? pinned + NAV_HEIGHT + TITLE_GAP
              : { xs: HEADER_HEIGHT.xs + NAV_HEIGHT + TITLE_GAP, md: HEADER_HEIGHT.md + NAV_HEIGHT + TITLE_GAP },
          }}
        >
          {category.name[lang]}
        </Typography>
        {category.tempColumns && (
          <Box aria-hidden sx={{ display: 'flex', pb: 0.25 }}>
            {[copy.hot, copy.iced].map((label) => (
              <Box
                key={label}
                sx={{ width: PRICE_COL, textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: brand.ink45 }}
              >
                {label}
              </Box>
            ))}
          </Box>
        )}
      </Box>

      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {category.rows.map((row) => (
          <MenuRow key={row.id} row={row} lang={lang} tempColumns={category.tempColumns} href={row.extra ? null : `${collect}?drink=${encodeURIComponent(row.id)}`} />
        ))}
      </Box>
    </Box>
  );
}

function MenuRow({ row, lang, tempColumns, href }: { row: ListRow; lang: Lang; tempColumns: boolean; href: string | null }) {
  const { t } = useLanguage();
  const copy = t.menuList;
  const name = row.name[lang];

  const body = (
    <>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          translate="no"
          sx={{ fontWeight: 600, fontSize: '1.0625rem', lineHeight: 1.35, color: row.soldOut ? brand.ink45 : brand.ink }}
        >
          <span data-testid="menu-row-name">{name}</span>
          {row.soldOut && (
            <Box
              component="span"
              sx={{
                ml: 1,
                px: 1,
                py: 0.25,
                borderRadius: `${radius.pill}px`,
                backgroundColor: brand.rosePinkTint,
                color: brand.rosePinkDeep,
                fontSize: '0.6875rem',
                fontWeight: 600,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                verticalAlign: '0.15em',
                whiteSpace: 'nowrap',
              }}
            >
              {copy.soldOut}
            </Box>
          )}
        </Typography>
        {row.note && (
          <Typography
            sx={{
              color: brand.ink70,
              fontSize: '0.9rem',
              lineHeight: 1.45,
              mt: 0.25,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {row.note[lang]}
          </Typography>
        )}
        {row.options && (
          <Typography sx={{ color: brand.ink45, fontSize: '0.8125rem', lineHeight: 1.5, mt: 0.5 }}>{row.options[lang]}</Typography>
        )}
      </Box>

      {!row.choices && <Prices row={row} tempColumns={tempColumns} lang={lang} free={copy.free} />}

      {row.choices && (
        <Box component="ul" sx={{ gridColumn: '1 / -1', listStyle: 'none', m: 0, mt: 0.75, p: 0 }}>
          {row.choices.map((choice, index) => (
            <Box
              component="li"
              key={`${choice.name.en}-${index}`}
              sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, py: 0.375 }}
            >
              <Typography sx={{ color: brand.ink70, fontSize: '0.9rem', lineHeight: 1.45, minWidth: 0 }}>{choice.name[lang]}</Typography>
              <PriceText cents={choice.cents} lang={lang} extra={row.extra} free={copy.free} muted={row.soldOut} />
            </Box>
          ))}
        </Box>
      )}
    </>
  );

  const layout = {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 2,
    alignItems: 'start',
    py: 1.75,
  } as const;

  return (
    <Box component="li" data-testid="menu-row" sx={{ borderBottom: `1px solid ${brand.ink06}` }}>
      {href ? (
        <Box
          component={Link}
          href={href}
          prefetch={false}
          sx={{
            ...layout,
            // The hover wash reaches past the text, so the row reads as one thing to tap.
            mx: { xs: -1.5, sm: -2 },
            px: { xs: 1.5, sm: 2 },
            borderRadius: `${radius.md}px`,
            color: 'inherit',
            textDecoration: 'none',
            transition: `background-color ${motion.fast} ${motion.easeStandard}`,
            '@media (hover: hover)': { '&:hover': { backgroundColor: 'rgba(247, 155, 164, 0.12)' } },
            '&:active': { backgroundColor: 'rgba(247, 155, 164, 0.18)' },
            '&:focus-visible': { outline: `2px solid ${brand.rosePinkDeep}`, outlineOffset: -2 },
          }}
        >
          {body}
        </Box>
      ) : (
        <Box sx={layout}>{body}</Box>
      )}
    </Box>
  );
}

/** A row's price: under the hot and iced columns where the category has them, else one number. */
function Prices({ row, tempColumns, lang, free }: { row: ListRow; tempColumns: boolean; lang: Lang; free: string }) {
  const { price } = row;
  if (tempColumns) {
    // One price in a hot/iced category is the hot one: an espresso, a tea.
    const [hot, iced] = price.kind === 'temp' ? [price.hot, price.iced] : [price.cents, undefined];
    return (
      <Box sx={{ display: 'flex' }}>
        {[hot, iced].map((cents, index) => (
          <Box key={index} sx={{ width: PRICE_COL, textAlign: 'right' }}>
            <PriceText cents={cents} lang={lang} extra={false} free={free} muted={row.soldOut} dash />
          </Box>
        ))}
      </Box>
    );
  }
  const cents = price.kind === 'one' ? price.cents : (price.hot ?? price.iced);
  return <PriceText cents={cents} lang={lang} extra={row.extra} free={free} muted={row.soldOut} />;
}

function PriceText({
  cents,
  lang,
  extra,
  free,
  muted,
  dash = false,
}: {
  cents: number | undefined;
  lang: Lang;
  extra: boolean;
  free: string;
  muted: boolean;
  dash?: boolean;
}) {
  if (cents === undefined) {
    return dash ? (
      <Box component="span" aria-hidden sx={{ color: brand.ink12, fontWeight: 500 }}>
        —
      </Box>
    ) : null;
  }
  const label = extra && cents === 0 ? free : `${extra ? '+' : ''}${formatMenuPrice(cents, lang)}`;
  return (
    <Box
      component="span"
      sx={{
        fontFamily: 'var(--font-poppins), sans-serif',
        fontWeight: extra && cents === 0 ? 500 : 600,
        fontSize: extra && cents === 0 ? '0.875rem' : '1rem',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        color: muted ? brand.ink45 : extra && cents === 0 ? brand.matchaGreenDeep : brand.ink,
      }}
    >
      {label}
    </Box>
  );
}
