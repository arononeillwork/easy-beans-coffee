import Image from 'next/image';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import InstagramIcon from '@mui/icons-material/Instagram';
import type { SiteContent } from '@/i18n/content/en';
import { INSTAGRAM_URL } from '@/shared/lib/social';
import { brand, radius, shadow } from '@/theme/brand';
import { LazyVideo } from './LazyVideo';

/** How wide one collage column renders: half the card on a phone, a fixed tile on desktop. */
const TILE_SIZES = '(max-width: 900px) 45vw, 270px';

/**
 * The café on a normal day, as a collage: the second film in one tall tile,
 * two photographs stacked beside it.
 *
 * It comes straight after the hero, which ends on a film of its own, so this
 * block must not read as "another video". The words lead, the film is half the
 * width it would be alone, and the stills beside it make the set a picture
 * wall rather than a player. On a phone the three parts are separate grid
 * items (words, collage, button); on desktop the words and button share the
 * left column and the collage takes the right.
 */
export function CafeFilm({ t }: { t: SiteContent }) {
  return (
    <Box component="section" aria-labelledby="film-title" sx={{ pt: { xs: 5, md: 10 }, pb: { xs: 9, md: 14 } }}>
      <Container maxWidth="lg">
        <Box
          sx={{
            backgroundColor: brand.roseWash,
            borderRadius: `${radius.xl}px`,
            p: { xs: 2.5, sm: 5, md: 7 },
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 560px)' },
            gridTemplateAreas: {
              xs: '"words" "collage" "cta"',
              md: '"words collage" "cta collage"',
            },
            gridTemplateRows: { md: '1fr 1fr' },
            columnGap: { md: 8 },
            rowGap: { xs: 3, md: 4 },
          }}
        >
          <Box sx={{ gridArea: 'words', alignSelf: { md: 'end' }, pt: { xs: 1, sm: 0 } }}>
            <Typography id="film-title" variant="h2" sx={{ fontSize: { xs: 'clamp(2rem, 9vw, 2.75rem)', md: 'clamp(2.75rem, 4.4vw, 4rem)' }, maxWidth: '13ch' }}>
              {t.video.headline}
            </Typography>
            <Typography sx={{ mt: 2, fontSize: { md: '1.125rem' }, color: brand.ink70, maxWidth: '38ch' }}>{t.video.body}</Typography>
          </Box>

          <Box
            sx={{
              gridArea: 'collage',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gridTemplateRows: '1fr 1fr',
              gap: { xs: 1.25, md: 2 },
            }}
          >
            {/* The film sets the height; the two stills split it. */}
            <Box sx={{ gridRow: '1 / 3', aspectRatio: '9 / 16' }}>
              <LazyVideo
                src="/media/cafe-tuesday.mp4"
                poster="/media/cafe-tuesday-poster.webp"
                label={t.video.label}
                sizes={TILE_SIZES}
              />
            </Box>
            <Still src="/media/strawberry-matcha-can.webp" alt={t.video.canAlt} position="center 55%" />
            <Still src="/media/ube-latte.webp" alt={t.video.cupAlt} position="center 52%" />
          </Box>

          <Box sx={{ gridArea: 'cta', alignSelf: 'start' }}>
            <Button
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              variant="contained"
              startIcon={<InstagramIcon />}
            >
              {t.video.cta}
            </Button>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}

function Still({ src, alt, position }: { src: string; alt: string; position: string }) {
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: 0,
        borderRadius: `${radius.lg}px`,
        overflow: 'hidden',
        boxShadow: shadow.soft,
        backgroundColor: brand.limewashTint,
      }}
    >
      <Image src={src} alt={alt} fill sizes={TILE_SIZES} style={{ objectFit: 'cover', objectPosition: position }} />
    </Box>
  );
}
