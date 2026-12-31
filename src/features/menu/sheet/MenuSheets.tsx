/**
 * The menu page's sheets, drawn like the printed menu: a paper sheet per part
 * of the menu on the site's cream, outlined in rose, white cards on it, coffee as a hot/iced price
 * table, bakes as photo cards, the smoothies and toasties as lists, pancakes
 * and tostadas as rows with a photo, and the lettered allergen dots with their
 * key under each sheet.
 *
 * What goes on it is worked out in ./menuSheet; this only draws it. No hooks
 * and no state, so it renders on the server and ships no script.
 */
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import type { Lang } from '@/i18n/config';
import { localePath } from '@/i18n/config';
import type { SiteContent } from '@/i18n/content/en';
import { brand, radius, shadow } from '@/theme/brand';
import { isMenuPhotoHost, optimized } from '../livePhoto';
import type { Bilingual } from '../types';
import { MARK_LABEL, MARK_LETTER, MARKS, type Mark } from './marks';
import type { OptionGroup, Sheet, SheetBlock, SheetId, SheetItem, SheetPrice, Tone } from './menuSheet';

type Copy = SiteContent['menuSheet'];

interface Ctx {
  lang: Lang;
  t: Copy;
}

const DISPLAY = 'var(--font-poppins), system-ui, sans-serif';

/**
 * The site header, pinned at the top. This page has no newsletter bar above
 * it (see components/marketing/offerSeen), so the header alone.
 */
const PINNED_HEADER = { xs: 60, md: 68 } as const;

/** The parts listed in the jump links on a phone; wider, all of them. */
const ON_A_PHONE: ReadonlySet<SheetId> = new Set(['drinks', 'food']);

/** The sheet: a warm paper white, a shade lighter than the site's cream. */
const PAPER = '#FBF7F2';
/**
 * The rose of the printed menu, now a line round each sheet rather than the
 * ground under them: the page reads as the site's cream, and the pink frames.
 */
const OUTLINE = `2px solid ${brand.rosePink}`;
const BROWN = '#2E2420';
/** The order button pressed or hovered: the deep rose a step darker. */
const ORDER_HOVER = '#94495A';

const TONE: Record<Tone, string> = {
  rose: brand.rosePinkDeep,
  matcha: brand.matchaGreenDeep,
  ink: BROWN,
};

/**
 * The allergen dots, coloured as on the printed menu so a regular reads them
 * at a glance; V (vegan) is a ring rather than a dot.
 */
const DOT: Record<Mark, string> = {
  gluten: '#C8834E',
  milk: '#5B8ED6',
  egg: '#E2A93B',
  nuts: '#C0464F',
  soy: '#4E8A5C',
  vegan: '#4E8A5C',
};

/** "€3.80" / "€3,80": always two decimals, so a column of prices lines up. */
function price(cents: number, lang: Lang): string {
  return `€${new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-IE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

/** Square's photos go through the site's optimizer at the size shown; the site's own are served as they are. */
function photoSrc(url: string, width: number): string {
  if (url.startsWith('/')) return url;
  try {
    return isMenuPhotoHost(new URL(url)) ? optimized(url, width) : url;
  } catch {
    return url;
  }
}

const say = (value: Bilingual, lang: Lang) => value[lang];

export function MenuSheets({ sheets, lang, t }: { sheets: Sheet[]; lang: Lang; t: Copy }) {
  const ctx: Ctx = { lang, t };
  return (
    <Box sx={{ backgroundColor: brand.cream, pt: { xs: 1, md: 2 }, pb: { xs: 4, md: 7 } }}>
      <Box sx={{ maxWidth: 1120, mx: 'auto', px: { xs: 1.25, sm: 2.5, md: 3 } }}>
        <Title ctx={ctx} />
        <JumpLinks sheets={sheets} ctx={ctx} />
        <Box sx={{ display: 'grid', gap: { xs: 2.5, md: 4 } }}>
          {sheets.map((sheet) => (
            <SheetView key={sheet.id} sheet={sheet} ctx={ctx} />
          ))}
        </Box>
        <OrderBand ctx={ctx} />
        <OrderDock ctx={ctx} />
      </Box>
    </Box>
  );
}

// ── The top: the way to each sheet, ordering ─────────────────────────────────

/**
 * No masthead: the sheets start straight under the header, with only the jump
 * links above them. The page still has its h1, for screen readers and search,
 * the way /order does.
 */
function Title({ ctx }: { ctx: Ctx }) {
  return (
    <Box component="h1" sx={visuallyHidden}>
      {ctx.t.title}
    </Box>
  );
}

/**
 * The way to each sheet, and to ordering. Its own block beside the sheets, so
 * it stays pinned under the header the whole way down.
 *
 * On a computer the order button sits after the parts, set apart by a line.
 * Narrower than that there's no room for both in one row (the button covered
 * the parts), so the parts get the whole bar and the button docks at the
 * bottom of the screen instead (OrderDock).
 *
 * On a phone only Drinks and Food are listed, centred: the owner's choice.
 * The other parts are still on the page, a scroll away.
 */
function JumpLinks({ sheets, ctx }: { sheets: Sheet[]; ctx: Ctx }) {
  const { t, lang } = ctx;
  return (
    <Box
      component="nav"
      aria-label={t.jump}
      sx={{
        position: 'sticky',
        top: PINNED_HEADER,
        zIndex: 2,
        mb: { xs: 2, md: 3 },
        // Below md the parts scroll edge to edge, out of the page's side padding.
        mx: { xs: -1.25, sm: -2.5, md: 0 },
        py: 1,
        px: { xs: 1.25, sm: 2.5, md: 0 },
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        // Centred only where they all fit: centring a row that overflows cuts off its first part. On a phone that
        // is the two of them, Drinks and Food; on a tablet every part is listed, so the row starts at the left.
        justifyContent: { xs: 'center', sm: 'flex-start', md: 'center' },
        overflowX: 'auto',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
        backgroundColor: brand.cream,
      }}
    >
      {sheets.map((sheet) => (
        <Box
          key={sheet.id}
          component="a"
          href={`#${sheet.id}`}
          sx={{
            display: { xs: ON_A_PHONE.has(sheet.id) ? 'block' : 'none', sm: 'block' },
            flexShrink: 0,
            px: 2,
            py: 0.875,
            borderRadius: `${radius.pill}px`,
            backgroundColor: PAPER,
            border: `1.5px solid ${brand.rosePink}`,
            color: BROWN,
            fontFamily: DISPLAY,
            fontWeight: 600,
            fontSize: '0.8125rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            textDecoration: 'none',
            whiteSpace: 'nowrap',
            '&:hover, &:focus-visible': { backgroundColor: brand.rosePinkTint },
          }}
        >
          {say(sheet.title, lang)}
        </Box>
      ))}
      {/* Not one of the parts but the way to order, so set apart from them by a line. */}
      <Box
        sx={{
          flexShrink: 0,
          display: { xs: 'none', md: 'flex' },
          alignItems: 'center',
          ml: 1,
          pl: 2,
          borderLeft: `2px solid ${brand.rosePink}`,
        }}
      >
        <OrderButton ctx={ctx} />
      </Box>
    </Box>
  );
}

/**
 * The way to order, deep rose with a white border to lift it off whatever is
 * under it, a bag before and an arrow after.
 */
function OrderButton({ ctx, docked = false }: { ctx: Ctx; docked?: boolean }) {
  const { t, lang } = ctx;
  return (
    <Box
      component={Link}
      href={localePath(lang, '/order')}
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: docked ? 1 : 0.875,
        width: docked ? '100%' : 'auto',
        px: docked ? 2.5 : 2.25,
        py: docked ? 1.5 : 0.75,
        border: `2px solid ${brand.white}`,
        borderRadius: `${radius.pill}px`,
        backgroundColor: brand.rosePinkDeep,
        color: brand.white,
        boxShadow: docked ? '0 10px 24px -8px rgba(110, 40, 55, 0.55)' : '0 6px 16px -6px rgba(110, 40, 55, 0.6)',
        fontFamily: DISPLAY,
        fontWeight: 600,
        fontSize: docked ? '1rem' : '0.9375rem',
        textDecoration: 'none',
        whiteSpace: 'nowrap',
        transition: 'background-color 150ms ease, box-shadow 150ms ease, transform 150ms ease',
        '& .order-arrow': { transition: 'transform 150ms ease' },
        '&:hover, &:focus-visible': {
          backgroundColor: ORDER_HOVER,
          boxShadow: '0 8px 20px -6px rgba(110, 40, 55, 0.7)',
          transform: 'translateY(-1px)',
        },
        '&:active': { backgroundColor: ORDER_HOVER },
        '&:hover .order-arrow, &:focus-visible .order-arrow': { transform: 'translateX(3px)' },
        '&:focus-visible': { outline: `3px solid ${BROWN}`, outlineOffset: 2 },
      }}
    >
      <Box
        component="svg"
        viewBox="0 0 24 24"
        aria-hidden
        sx={{ width: docked ? 20 : 18, height: docked ? 20 : 18, fill: 'currentColor', flexShrink: 0 }}
      >
        <path d="M18 6h-2c0-2.21-1.79-4-4-4S8 3.79 8 6H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2m-6-2c1.1 0 2 .9 2 2h-4c0-1.1.9-2 2-2m6 16H6V8h2v2c0 .55.45 1 1 1s1-.45 1-1V8h4v2c0 .55.45 1 1 1s1-.45 1-1V8h2z" />
      </Box>
      {t.orderCta}
      <Box component="span" className="order-arrow" aria-hidden>
        →
      </Box>
    </Box>
  );
}

/**
 * On a phone or tablet, the way to order docked at the bottom of the screen
 * while the menu is read. Sticky, not fixed: it comes to rest at the end of
 * the menu, under the band asking if they want it ready, so it never sits on
 * the footer.
 */
function OrderDock({ ctx }: { ctx: Ctx }) {
  return (
    <Box
      sx={{
        display: { xs: 'block', md: 'none' },
        position: 'sticky',
        bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
        zIndex: 2,
        mt: 1.5,
        mx: 'auto',
        maxWidth: 440,
      }}
    >
      <OrderButton ctx={ctx} docked />
    </Box>
  );
}

/** The end of the menu. On a phone or tablet the docked button rests just under it, in place of its own. */
function OrderBand({ ctx }: { ctx: Ctx }) {
  const { t, lang } = ctx;
  return (
    <Box
      sx={{
        mt: { xs: 2.5, md: 4 },
        p: { xs: 2.5, md: 3 },
        borderRadius: `${radius.xl}px`,
        backgroundColor: PAPER,
        border: OUTLINE,
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        textAlign: 'center',
      }}
    >
      <Box component="p" sx={{ m: 0, fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.125rem', color: BROWN }}>
        {t.orderLine}
      </Box>
      <Button
        component={Link}
        href={localePath(lang, '/order')}
        variant="contained"
        size="large"
        sx={{ display: { xs: 'none', md: 'inline-flex' } }}
      >
        {t.orderCta}
      </Button>
    </Box>
  );
}

// ── A sheet ──────────────────────────────────────────────────────────────────

function SheetView({ sheet, ctx }: { sheet: Sheet; ctx: Ctx }) {
  const { lang, t } = ctx;
  const marked = new Set(
    sheet.blocks.flatMap((block) => [
      ...block.items.flatMap((item) => item.marks),
      ...[...block.groups, ...block.addOns].flatMap((group) => group.options.flatMap((option) => option.marks)),
    ]),
  );

  // Price tables sit two across, as on the printed menu: the first on the left,
  // the others stacked on the right (Specialties with Tea under it). Both columns
  // end level: the last card of the shorter one grows to meet the other. The milk
  // and syrup boxes go with them: across both columns under the tables on a laptop,
  // between Specialties and Tea on a phone (the owner's choice).
  const rows: SheetBlock[][] = [];
  for (const block of sheet.blocks) {
    const last = rows.at(-1);
    const joins = block.layout === 'table' || (block.layout === 'boxes' && last && last.length > 1);
    if (joins && last?.[0].layout === 'table') last.push(block);
    else rows.push([block]);
  }

  return (
    <Box
      component="section"
      id={sheet.id}
      aria-labelledby={`${sheet.id}-title`}
      sx={{
        // Below the pinned header and the row of links that stays under it.
        scrollMarginTop: { xs: PINNED_HEADER.xs + 60, md: PINNED_HEADER.md + 64 },
        backgroundColor: PAPER,
        border: OUTLINE,
        borderRadius: { xs: `${radius.lg}px`, md: '28px' },
        px: { xs: 1.75, sm: 3, md: 5 },
        pt: { xs: 3, md: 4.5 },
        pb: { xs: 2.5, md: 3.5 },
      }}
    >
      <Box
        component="h2"
        id={`${sheet.id}-title`}
        sx={{
          m: 0,
          mb: { xs: 2.5, md: 3.5 },
          textAlign: 'center',
          fontFamily: DISPLAY,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.03em',
          fontSize: { xs: '2rem', md: '2.75rem' },
          lineHeight: 1.05,
          color: BROWN,
        }}
      >
        {say(sheet.title, lang)}
      </Box>

      <Box sx={{ display: 'grid', gap: { xs: 3, md: 4 } }}>
        {rows.map((row) =>
          row.length > 1 ? (
            <Box
              key={row.map((block) => block.id).join('+')}
              sx={{
                display: 'grid',
                gap: { xs: 3, md: 4 },
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
                '& [data-block="drink-extras"]': { order: { xs: 1, md: 0 }, gridColumn: { md: '1 / -1' } },
                '& [data-block="tea"]': { order: { xs: 2, md: 0 } },
              }}
            >
              <BlockView block={row[0]} ctx={ctx} />
              {/* No box of its own on a phone, so the extras can sit between its tables. */}
              <Box sx={{ display: { xs: 'contents', md: 'flex' }, flexDirection: 'column', gap: 4, '& > :last-child': { flexGrow: 1 } }}>
                {row.slice(1).filter((block) => block.layout === 'table').map((block) => (
                  <BlockView key={block.id} block={block} ctx={ctx} />
                ))}
              </Box>
              {row.filter((block) => block.layout === 'boxes').map((block) => (
                <BlockView key={block.id} block={block} ctx={ctx} />
              ))}
            </Box>
          ) : (
            <BlockView key={row[0].id} block={row[0]} ctx={ctx} />
          ),
        )}
      </Box>

      {marked.size > 0 && <MarkKey marks={MARKS.filter((mark) => marked.has(mark))} lang={lang} label={t.allergens} />}
      <Box component="p" sx={{ m: 0, mt: 2, textAlign: 'center', fontSize: '0.8125rem', fontWeight: 600, color: BROWN }}>
        {t.allergyNote}
      </Box>
    </Box>
  );
}

function BlockHeading({ block, lang }: { block: SheetBlock; lang: Lang }) {
  return (
    <Box sx={{ mb: 1.25 }}>
      <Box
        component="h3"
        sx={{
          m: 0,
          fontFamily: DISPLAY,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.03em',
          fontSize: { xs: '1.25rem', md: '1.375rem' },
          color: TONE[block.tone],
        }}
      >
        {say(block.title, lang)}
      </Box>
      {block.note && (
        <Box component="p" sx={{ m: 0, mt: 0.25, fontSize: '0.875rem', color: brand.ink70 }}>
          {say(block.note, lang)}
        </Box>
      )}
    </Box>
  );
}

function BlockView({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang } = ctx;
  const body = (() => {
    switch (block.layout) {
      case 'table':
        return <PriceTable block={block} ctx={ctx} />;
      case 'boxes':
        return <Boxes block={block} ctx={ctx} />;
      case 'cards':
        return <Cards block={block} ctx={ctx} />;
      case 'rows':
        return <Rows block={block} ctx={ctx} />;
      case 'band':
        return <Band block={block} ctx={ctx} />;
      case 'feature':
        return <Feature block={block} ctx={ctx} />;
      default:
        return <List block={block} ctx={ctx} />;
    }
  })();
  return (
    <Box data-block={block.id} sx={block.layout === 'table' ? { display: 'flex', flexDirection: 'column' } : undefined}>
      {block.layout !== 'boxes' && block.layout !== 'band' && <BlockHeading block={block} lang={lang} />}
      {body}
    </Box>
  );
}

// ── The pieces ───────────────────────────────────────────────────────────────

const card = {
  backgroundColor: brand.white,
  borderRadius: `${radius.lg}px`,
  boxShadow: shadow.soft,
} as const;

const itemName = {
  fontFamily: DISPLAY,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  fontSize: { xs: '0.8125rem', md: '0.875rem' },
  lineHeight: 1.35,
  color: BROWN,
} as const;

const small = { fontSize: '0.8125rem', lineHeight: 1.45, color: brand.ink70 } as const;

const priceText = {
  fontFamily: DISPLAY,
  fontWeight: 600,
  fontSize: { xs: '0.875rem', md: '0.9375rem' },
  color: BROWN,
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
} as const;

function Dots({ marks, lang }: { marks: Mark[]; lang: Lang }) {
  if (marks.length === 0) return null;
  return (
    <Box
      component="span"
      role="img"
      aria-label={marks.map((mark) => MARK_LABEL[mark][lang]).join(', ')}
      sx={{ display: 'inline-flex', gap: 0.375, verticalAlign: 'middle', ml: 0.75 }}
    >
      {marks.map((mark) => (
        <Dot key={mark} mark={mark} lang={lang} />
      ))}
    </Box>
  );
}

function Dot({ mark, lang, size = 18 }: { mark: Mark; lang: Lang; size?: number }) {
  const ring = mark === 'vegan';
  return (
    <Box
      component="span"
      aria-hidden
      title={MARK_LABEL[mark][lang]}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: '50%',
        fontFamily: DISPLAY,
        fontWeight: 600,
        fontSize: size * 0.55,
        lineHeight: 1,
        letterSpacing: 0,
        textTransform: 'none',
        backgroundColor: ring ? 'transparent' : DOT[mark],
        color: ring ? DOT[mark] : brand.white,
        boxShadow: ring ? `inset 0 0 0 1.5px ${DOT[mark]}` : 'none',
        flexShrink: 0,
      }}
    >
      {MARK_LETTER[mark][lang]}
    </Box>
  );
}

function MarkKey({ marks, lang, label }: { marks: Mark[]; lang: Lang; label: string }) {
  return (
    <Box
      aria-label={label}
      role="list"
      sx={{
        mt: { xs: 3, md: 4 },
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        columnGap: 2,
        rowGap: 1,
      }}
    >
      {marks.map((mark) => (
        <Box key={mark} role="listitem" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, fontSize: '0.8125rem', color: BROWN }}>
          <Dot mark={mark} lang={lang} />
          {MARK_LABEL[mark][lang]}
        </Box>
      ))}
    </Box>
  );
}

function SoldOut({ ctx }: { ctx: Ctx }) {
  return (
    <Box
      component="span"
      sx={{
        ml: 1,
        px: 0.875,
        py: 0.25,
        borderRadius: `${radius.pill}px`,
        backgroundColor: brand.limewashTint,
        color: brand.ink70,
        fontSize: '0.6875rem',
        fontWeight: 600,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
        verticalAlign: 'middle',
      }}
    >
      {ctx.t.soldOut}
    </Box>
  );
}

/** The item's name with its dots, sold-out tag and own extras line. */
function ItemTitle({ item, ctx }: { item: SheetItem; ctx: Ctx }) {
  const { lang, t } = ctx;
  return (
    <>
      <Box sx={itemName}>
        {say(item.name, lang)}
        <Dots marks={item.marks} lang={lang} />
        {item.soldOut && <SoldOut ctx={ctx} />}
      </Box>
      {item.with && (
        <Box sx={small}>
          {t.with} {say(item.with.name, lang).toLowerCase()}
          {item.with.cents ? ` +${price(item.with.cents, lang)}` : ''}
        </Box>
      )}
    </>
  );
}

/**
 * What's left to say about the ways it's sold: one price for every flavour
 * ("Coca-Cola · Fanta…"), or each with its own.
 */
function VariantsLine({ prices, lang }: { prices: SheetPrice[]; lang: Lang }) {
  const named = prices.filter((entry) => entry.label);
  if (named.length < 2) return null;
  const same = new Set(prices.map((entry) => entry.cents)).size === 1;
  return (
    <Box sx={small}>
      {named
        .map((entry) => (same || entry.cents === null ? say(entry.label!, lang) : `${say(entry.label!, lang)} ${price(entry.cents, lang)}`))
        .join(' · ')}
    </Box>
  );
}

/** The item's one price, or its lowest when its variants differ ("from" is implied by the line under it). */
function mainPrice(prices: SheetPrice[]): number | null {
  const known = prices.flatMap((entry) => (entry.cents === null ? [] : [entry.cents]));
  return known.length ? Math.min(...known) : null;
}

function PriceTable({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang, t } = ctx;
  const cols = block.hotOnly ? '1fr 4.25rem' : '1fr 4.25rem 4.25rem';
  const head = { fontSize: '0.75rem', color: brand.ink45, textAlign: 'right' } as const;
  return (
    <Box sx={{ ...card, px: { xs: 2, md: 2.5 }, py: { xs: 1.5, md: 2 }, flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: cols, pb: 0.5 }} aria-hidden>
        <span />
        <Box sx={head}>{t.hot}</Box>
        {!block.hotOnly && <Box sx={head}>{t.iced}</Box>}
      </Box>
      {/* A card grown to line up shares the extra height out between its rows. */}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, flexGrow: 1, display: 'grid' }}>
        {block.items.map((item) => (
          <Box
            component="li"
            key={item.id}
            sx={{
              display: 'grid',
              gridTemplateColumns: cols,
              alignItems: 'baseline',
              alignContent: 'center',
              py: 1,
              '& + &': { borderTop: `1px solid ${brand.ink12}` },
            }}
          >
            <Box sx={{ pr: 1 }}>
              <ItemTitle item={item} ctx={ctx} />
            </Box>
            <Cell cents={item.hot} lang={lang} label={t.hot} />
            {!block.hotOnly && <Cell cents={item.iced} lang={lang} label={t.iced} />}
          </Box>
        ))}
      </Box>
      <AddOns groups={block.addOns} ctx={ctx} />
    </Box>
  );
}

function Cell({ cents, lang, label }: { cents: number | null; lang: Lang; label: string }) {
  return (
    <Box sx={{ ...priceText, textAlign: 'right' }}>
      {cents === null ? (
        <Box component="span" aria-label={`${label}: —`} sx={{ color: brand.ink45, fontWeight: 400 }}>
          —
        </Box>
      ) : (
        <>
          <Box component="span" sx={visuallyHidden}>
            {label}{' '}
          </Box>
          {price(cents, lang)}
        </>
      )}
    </Box>
  );
}

// In px: MUI reads a bare 1 as 100%.
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/**
 * "+ Extra shot €0.50", and a list's options after it when it has more than one.
 * When every option that costs something costs the same, that price is on the
 * right and a free one says so; otherwise each has its own beside it.
 */
function AddOns({ groups, ctx }: { groups: OptionGroup[]; ctx: Ctx }) {
  const { lang, t } = ctx;
  if (groups.length === 0) return null;
  return (
    <Box sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${brand.ink12}`, display: 'grid', gap: 0.75 }}>
      {groups.map((group) => {
        const paid = [...new Set(group.options.flatMap((option) => (option.cents ? [option.cents] : [])))];
        const each = group.cents ?? (paid.length === 1 ? paid[0] : null);
        const optionText = (option: OptionGroup['options'][number]) => {
          const name = say(option.name, lang);
          if (paid.length > 1 && option.cents) return `${name} +${price(option.cents, lang)}`;
          return paid.length > 0 && option.cents === 0 ? `${name} (${t.free})` : name;
        };
        return (
          <Box key={group.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'baseline' }}>
            <Box>
              <Box component="span" sx={{ ...itemName, color: brand.ink70 }}>
                {group.included ? '' : '+ '}
                {say(group.title, lang)}
              </Box>
              {group.options.length > 1 && (
                <Box sx={small}>{group.options.map(optionText).join(' · ')}{group.after ? ` ${say(group.after, lang)}` : ''}</Box>
              )}
            </Box>
            {each ? <Box sx={priceText}>+{price(each, lang)}</Box> : null}
          </Box>
        );
      })}
    </Box>
  );
}

/** The milks, the syrups and "Can it!", side by side. */
function Boxes({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang, t } = ctx;
  const fills = [brand.matchaTint, '#FBE4D2', brand.lilacTint];
  const inks = [brand.matchaGreenDeep, '#9A5A2B', '#6E5A93'];
  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 1.5, md: 2 },
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: `repeat(${block.groups.length + (block.canIt ? 1 : 0)}, 1fr)` },
      }}
    >
      {block.groups.map((group, index) => (
        <Box
          key={group.id}
          sx={{ backgroundColor: fills[index % fills.length], borderRadius: `${radius.lg}px`, p: { xs: 2, md: 2.25 } }}
        >
          <OptionBox group={group} lang={lang} ink={inks[index % inks.length]} />
        </Box>
      ))}
      {block.canIt && (
        <Box sx={{ backgroundColor: brand.rosePinkTint, borderRadius: `${radius.lg}px`, p: { xs: 2, md: 2.25 } }}>
          <Box component="h3" sx={{ m: 0, mb: 0.75, fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.0625rem', color: brand.rosePinkDeep, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            {t.canIt.title}
          </Box>
          <Box component="p" sx={{ m: 0, fontSize: '0.9375rem', color: BROWN }}>
            {t.canIt.text}{' '}
            <Box component="strong" sx={{ color: brand.rosePinkDeep }}>
              {t.canIt.strong}
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
}

function OptionBox({ group, lang, ink }: { group: OptionGroup; lang: Lang; ink: string }) {
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'baseline', columnGap: 1, flexWrap: 'wrap', mb: 0.75 }}>
        <Box component="h3" sx={{ m: 0, fontFamily: DISPLAY, fontWeight: 600, fontSize: '1.0625rem', color: ink, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
          {say(group.title, lang)}
        </Box>
        {group.cents ? <Box sx={{ ...priceText, color: ink }}>+{price(group.cents, lang)}</Box> : null}
        {group.note && <Box component="span" sx={small}>{say(group.note, lang)}</Box>}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', columnGap: 1.75, rowGap: 0.5 }}>
        {group.options.map((option) => (
          <Box component="li" key={say(option.name, lang)} sx={{ fontSize: '0.875rem', color: BROWN }}>
            {say(option.name, lang)}
            <Dots marks={option.marks} lang={lang} />
            {!group.cents && option.cents ? (
              <Box component="span" sx={{ ml: 0.75, fontWeight: 600 }}>
                +{price(option.cents, lang)}
              </Box>
            ) : null}
          </Box>
        ))}
      </Box>
    </>
  );
}

/** Name, what's in it and the price, a line each: smoothies, cold drinks. */
function List({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang } = ctx;
  return (
    <>
      <Box sx={{ ...card, px: { xs: 2, md: 2.5 }, py: { xs: 0.75, md: 1 } }}>
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {block.items.map((item) => {
            const cents = mainPrice(item.prices);
            return (
              <Box
                component="li"
                key={item.id}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: 2,
                  py: 1.25,
                  '& + &': { borderTop: `1px solid ${brand.ink12}` },
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <ItemTitle item={item} ctx={ctx} />
                  {item.description && <Box sx={small}>{say(item.description, lang)}</Box>}
                  <VariantsLine prices={item.prices} lang={lang} />
                </Box>
                {cents !== null && <Box sx={priceText}>{price(cents, lang)}</Box>}
              </Box>
            );
          })}
        </Box>
        <AddOns groups={block.addOns} ctx={ctx} />
      </Box>
      {block.groups.length > 0 && (
        <Box
          sx={{
            mt: 2,
            borderRadius: `${radius.lg}px`,
            backgroundColor: brand.matchaTint,
            p: { xs: 2, md: 2.5 },
            display: 'grid',
            gap: 1.5,
          }}
        >
          {block.groups.map((group) => (
            <OptionBox key={group.id} group={group} lang={lang} ink={brand.matchaGreenDeep} />
          ))}
        </Box>
      )}
    </>
  );
}

function Photo({ src, alt, width, sx }: { src: string | null; alt: string; width: number; sx: object }) {
  if (!src) {
    return (
      <Box
        aria-hidden
        sx={{
          ...sx,
          backgroundColor: brand.roseWash,
          backgroundImage: 'url(/logo.png)',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
          backgroundSize: 'auto 46%',
          opacity: 0.9,
        }}
      />
    );
  }
  return <Box component="img" src={photoSrc(src, width)} alt={alt} loading="lazy" decoding="async" sx={{ ...sx, objectFit: 'cover', display: 'block' }} />;
}

/** Photo cards: the bakes and cakes. */
function Cards({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang } = ctx;
  // Three to five across on a computer, so a short row is cards, not banners.
  const across = Math.max(3, Math.min(5, block.items.length));
  return (
    <Box
      component="ul"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gap: { xs: 1.25, md: 1.75 },
        gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: `repeat(${across}, 1fr)` },
      }}
    >
      {block.items.map((item) => {
        const cents = mainPrice(item.prices);
        return (
          <Box component="li" key={item.id} sx={{ ...card, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <Photo src={item.photo} alt={say(item.name, lang)} width={384} sx={{ width: '100%', aspectRatio: '4 / 3' }} />
            <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 0.75, flexGrow: 1 }}>
              <Box sx={itemName}>
                {say(item.name, lang)}
                {item.soldOut && <SoldOut ctx={ctx} />}
              </Box>
              {item.description && <Box sx={small}>{say(item.description, lang)}</Box>}
              <VariantsLine prices={item.prices} lang={lang} />
              <Box sx={{ mt: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ ml: -0.75 }}>
                  <Dots marks={item.marks} lang={lang} />
                </Box>
                {cents !== null && <Box sx={priceText}>{price(cents, lang)}</Box>}
              </Box>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** A photo on the left, then the name, what's in it and the price: pancakes, tostadas. Breakfast has no photo. */
function Rows({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang } = ctx;
  return (
    <Box sx={{ ...card, px: { xs: 1.5, md: 2 }, py: { xs: 0.75, md: 1 } }}>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {block.items.map((item) => {
          const cents = mainPrice(item.prices);
          return (
            <Box
              component="li"
              key={item.id}
              sx={{
                display: 'grid',
                gridTemplateColumns: block.noPhotos ? '1fr auto' : { xs: '88px 1fr auto', md: '168px 1fr auto' },
                alignItems: 'center',
                columnGap: { xs: 1.5, md: 2.5 },
                py: 1,
                '& + &': { borderTop: `1px solid ${brand.ink12}` },
              }}
            >
              {!block.noPhotos && (
                <Photo
                  src={item.photo}
                  alt={say(item.name, lang)}
                  width={384}
                  sx={{ width: '100%', aspectRatio: { xs: '1 / 1', md: '16 / 9' }, borderRadius: `${radius.md}px` }}
                />
              )}
              <Box sx={{ minWidth: 0 }}>
                <ItemTitle item={item} ctx={ctx} />
                {item.description && <Box sx={small}>{say(item.description, lang)}</Box>}
                <VariantsLine prices={item.prices} lang={lang} />
              </Box>
              {cents !== null ? <Box sx={priceText}>{price(cents, lang)}</Box> : <span />}
            </Box>
          );
        })}
      </Box>
      <AddOns groups={block.addOns} ctx={ctx} />
    </Box>
  );
}

/** One line: the beers, or a deal. */
function Band({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang } = ctx;
  const deal = block.id === 'deals';
  // A beer sold two ways (Corona, Corona Cero) is two entries on the line.
  const entries = block.items.flatMap((item) => {
    const named = item.prices.filter((entry) => entry.label);
    if (named.length >= 2) {
      return named.map((entry) => ({ key: `${item.id}-${entry.label!.en}`, name: say(entry.label!, lang), cents: entry.cents, item }));
    }
    return [{ key: item.id, name: say(item.name, lang), cents: mainPrice(item.prices), item }];
  });
  return (
    <Box
      sx={{
        ...card,
        backgroundColor: deal ? brand.rosePinkTint : brand.white,
        boxShadow: deal ? 'none' : shadow.soft,
        px: { xs: 2, md: 2.5 },
        py: { xs: 1.5, md: 1.75 },
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: { xs: 2, md: 3 },
        rowGap: 1,
      }}
    >
      <Box component="h3" sx={{ m: 0, fontFamily: DISPLAY, fontWeight: 600, fontSize: { xs: '1.125rem', md: '1.25rem' }, textTransform: 'uppercase', letterSpacing: '0.03em', color: TONE[block.tone] }}>
        {say(block.title, lang)}
      </Box>
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          flex: '1 1 320px',
          display: 'grid',
          gridTemplateColumns: deal ? '1fr' : { xs: '1fr', sm: 'repeat(auto-fit, minmax(170px, 1fr))' },
          columnGap: 3,
          rowGap: 1,
        }}
      >
        {entries.map(({ key, name, cents, item }) => (
          <Box component="li" key={key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1.5 }}>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={itemName}>
                {name}
                <Dots marks={item.marks} lang={lang} />
                {item.soldOut && <SoldOut ctx={ctx} />}
              </Box>
              {deal && item.description && <Box sx={small}>{say(item.description, lang)}</Box>}
            </Box>
            {cents !== null && <Box sx={priceText}>{price(cents, lang)}</Box>}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** The açaí bowl: its photo, and every list to build it from. */
function Feature({ block, ctx }: { block: SheetBlock; ctx: Ctx }) {
  const { lang } = ctx;
  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      {block.items.map((item) => {
        const cents = mainPrice(item.prices);
        return (
          <Box
            key={item.id}
            sx={{
              borderRadius: `${radius.lg}px`,
              backgroundColor: brand.rosePinkTint,
              p: { xs: 1.5, md: 2.5 },
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '220px 1fr', md: '300px 1fr' },
              gap: { xs: 1.75, md: 3 },
              alignItems: 'center',
            }}
          >
            <Photo src={item.photo} alt={say(item.name, lang)} width={640} sx={{ width: '100%', aspectRatio: '4 / 3', borderRadius: `${radius.md}px` }} />
            <Box sx={{ display: 'grid', gap: 1.25 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2 }}>
                {/* The heading already says "Açaí bowl"; its name again only when there are two. */}
                <Box>{block.items.length > 1 ? <ItemTitle item={item} ctx={ctx} /> : <Dots marks={item.marks} lang={lang} />}</Box>
                {cents !== null && <Box sx={{ ...priceText, fontSize: '1.125rem' }}>{price(cents, lang)}</Box>}
              </Box>
              {item.description && <Box sx={{ ...small, fontSize: '0.875rem' }}>{say(item.description, lang)}</Box>}
              <VariantsLine prices={item.prices} lang={lang} />
              {block.groups.map((group) => (
                <Box key={group.id} sx={{ pt: 1.25, borderTop: `1px solid rgba(168, 90, 104, 0.2)` }}>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
                    <Box component="h4" sx={{ m: 0, fontFamily: DISPLAY, fontWeight: 600, fontSize: '0.8125rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: brand.rosePinkDeep }}>
                      {say(group.title, lang)}
                    </Box>
                    {group.cents ? <Box sx={{ ...priceText, fontSize: '0.8125rem', color: brand.rosePinkDeep }}>+{price(group.cents, lang)}</Box> : null}
                  </Box>
                  <Box sx={{ fontSize: '0.875rem', color: BROWN, mt: 0.25 }}>
                    {group.options.map((option, index) => (
                      <Box component="span" key={say(option.name, lang)}>
                        {index > 0 && ' · '}
                        {say(option.name, lang)}
                        {!group.cents && option.cents ? ` +${price(option.cents, lang)}` : ''}
                        <Dots marks={option.marks} lang={lang} />
                      </Box>
                    ))}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
