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
import { brand, radius } from '@/theme/brand';
import { BoardRail } from './BoardRail';

/**
 * A short run of the menu, as a board: each drink's photo, its name and
 * today's price. Photo and price come from Square in the same snapshot (see
 * features/menu/livePhoto); `photo` is the site's own shot, shown only while
 * Square has none for that drink. Nothing else — the menu page has the
 * descriptions.
 */
const FEATURED: Array<{ id: string; photo: string }> = [
  { id: 'ube-latte', photo: 'ube-latte/iced-takeaway' },
  { id: 'cappuccino', photo: 'cappuccino/hot-takeaway' },
  { id: 'matcha-latte', photo: 'matcha-latte/iced-takeaway' },
  { id: 'pink-chai-latte', photo: 'pink-chai-latte/iced-takeaway' },
  { id: 'latte', photo: 'latte/iced-takeaway' },
  { id: 'berry-blast', photo: 'berry-blast/iced-takeaway' },
  { id: 'acai-bowl', photo: 'acai-bowl/na-sit-in' },
  { id: 'cold-brew', photo: 'cold-brew/iced-takeaway' },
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
    <Box component="section" aria-labelledby="board-title" sx={{ pt: { xs: 8, md: 12 }, pb: { xs: 9, md: 14 } }}>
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
        {tiles.map((tile) => (
          <Box component="li" key={tile.id} sx={{ scrollSnapAlign: 'start' }}>
            <Box
              component={Link}
              href={localePath(lang, '/order')}
              data-testid="board-drink"
              sx={{ display: 'block', color: 'inherit', textDecoration: 'none', '&:hover .board-photo': { transform: 'scale(1.03)' } }}
            >
              <Box
                sx={{
                  position: 'relative',
                  aspectRatio: '3 / 4',
                  borderRadius: `${radius.lg}px`,
                  overflow: 'hidden',
                  // Plain white: the photo as shot, no tint behind it.
                  backgroundColor: brand.white,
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
        ))}
      </BoardRail>
    </Box>
  );
}
