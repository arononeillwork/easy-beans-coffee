import Link from 'next/link';
import Image from 'next/image';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { localePath, type Lang } from '@/i18n/config';
import type { SiteContent } from '@/i18n/content/en';
import { boardDrinks } from '@/features/menu/agentMenu';
import { livePhoto, optimized } from '@/features/menu/livePhoto';
import type { PriceBook } from '@/features/menu/priceBook';
import { normalizeName } from '@/features/shop/retail';
import { bandGround, brand, radius } from '@/theme/brand';
import { BoardRail } from './BoardRail';

/**
 * A short run of the menu, as a board: each item's photo, its name and
 * today's price. Photo and price come from Square in the same snapshot (see
 * features/menu/livePhoto); `photo` is the site's own shot, shown only while
 * Square has none for that item. Nothing else — the menu page has the
 * descriptions.
 *
 * Order is the café's showpieces first — the açaí bowl leads, then the
 * signature drinks — and the classics every café has last. Every tile is the
 * same size: a double-width lead made one photo dwarf the rest. An item the
 * Business Agent stops listing drops out and the next one moves up.
 *
 * The band is white, between the cream hero and the cream sections below, so
 * the page alternates, fading in and out of the cream rather than cutting;
 * each photo sits on a cream tile so it still reads as a card on the white.
 */
const FEATURED: Array<{ id: string; photo: string }> = [
  { id: 'acai-bowl', photo: 'acai-bowl/na-sit-in' },
  { id: 'ube-latte', photo: 'ube-latte/iced-takeaway' },
  { id: 'pink-chai-latte', photo: 'pink-chai-latte/iced-takeaway' },
  { id: 'strawberry-matcha', photo: 'strawberry-matcha/iced-takeaway' },
  { id: 'berry-blast', photo: 'berry-blast/iced-takeaway' },
  { id: 'strawberry-ube', photo: 'strawberry-ube/iced-takeaway' },
  { id: 'matcha-latte', photo: 'matcha-latte/iced-takeaway' },
  { id: 'mango-matcha', photo: 'mango-matcha/iced-takeaway' },
  { id: 'cold-brew', photo: 'cold-brew/iced-takeaway' },
  { id: 'cappuccino', photo: 'cappuccino/hot-takeaway' },
];

function fromPrice(book: PriceBook, squareName: string): number | null {
  const item = book.items.find((entry) => entry.key === normalizeName(squareName));
  const cents = item?.variations.map((v) => v.cents).filter((c) => c > 0) ?? [];
  return cents.length ? Math.min(...cents) : null;
}

export function MenuBoard({ t, lang, prices }: { t: SiteContent; lang: Lang; prices: PriceBook }) {
  const euros = new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-IE', { style: 'currency', currency: prices.currency || 'EUR' });
  // Only what the Business Agent still lists: a drink taken off the menu there leaves this run too.
  const listed = new Map(boardDrinks(prices).map((drink) => [drink.id, drink]));
  const tiles = FEATURED.flatMap(({ id, photo }) => {
    const drink = listed.get(id);
    if (!drink) return [];
    const cents = fromPrice(prices, drink.square);
    const item = prices.items.find((i) => i.key === normalizeName(drink.square));
    const variants = new Set(item?.variations.map((v) => v.cents));
    // Square's photo comes already sized, with the device-cache time chosen in the Business Agent.
    const live = livePhoto(item);
    const src = live ? optimized(live, 640) : `/media/drinks/${photo}.webp`;
    return [{ id, src, remote: Boolean(live), name: drink.name[lang], cents, many: variants.size > 1 }];
  });

  return (
    <Box
      component="section"
      aria-labelledby="board-title"
      sx={{ background: bandGround(brand.white), pt: { xs: 9, md: 14 }, pb: { xs: 9, md: 14 }, mb: { xs: 5, md: 6 } }}
    >
      <Container maxWidth="lg">
        <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ mb: { xs: 3, md: 4 } }}>
          <Typography id="board-title" variant="h2">
            {t.board.title}
          </Typography>
          <Box
            component={Link}
            href={localePath(lang, '/order')}
            sx={{ color: brand.rosePinkDeep, fontWeight: 500, textUnderlineOffset: 4, '&:hover': { color: brand.ink } }}
          >
            {t.board.all}
          </Box>
        </Stack>
      </Container>

      <BoardRail prevLabel={t.board.prev} nextLabel={t.board.next}>
        {tiles.map((tile) => {
          return (
            <Box component="li" key={tile.id} sx={{ scrollSnapAlign: 'start' }}>
              <Box
                component={Link}
                // Straight to that drink in the studio, ready to order.
                href={`${localePath(lang, '/order/collect')}?drink=${tile.id}`}
                prefetch={false}
                data-testid="board-drink"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                  color: 'inherit',
                  textDecoration: 'none',
                  '&:hover .board-photo': { transform: 'scale(1.03)' },
                }}
              >
                <Box
                  sx={{
                    position: 'relative',
                    aspectRatio: '4 / 5',
                    borderRadius: `${radius.lg}px`,
                    overflow: 'hidden',
                    // Cream under the photo: a white-backed shot multiplies
                    // into it, so every tile reads as one card on the white band.
                    backgroundColor: brand.cream,
                  }}
                >
                  <Image
                    className="board-photo"
                    src={tile.src}
                    unoptimized={tile.remote}
                    alt=""
                    fill
                    sizes="(max-width: 600px) 64vw, (max-width: 900px) 38vw, 280px"
                    style={{ objectFit: 'cover', mixBlendMode: 'multiply', transition: 'transform 400ms cubic-bezier(.16,1,.3,1)' }}
                  />
                </Box>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1} sx={{ mt: 1.5 }}>
                  <Typography translate="no" sx={{ fontWeight: 500 }}>
                    {tile.name}
                  </Typography>
                  {tile.cents !== null && (
                    <Typography data-testid="board-price" sx={{ color: brand.ink70, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                      {tile.many ? `${t.board.from} ` : ''}
                      {euros.format(tile.cents / 100)}
                    </Typography>
                  )}
                </Stack>
              </Box>
            </Box>
          );
        })}
      </BoardRail>
    </Box>
  );
}
