import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import InstagramIcon from '@mui/icons-material/Instagram';
import type { SiteContent } from '@/i18n/content/en';
import { INSTAGRAM_URL } from '@/shared/lib/social';
import { brand, radius } from '@/theme/brand';
import { LazyVideo } from './LazyVideo';

/**
 * The café on a normal day: the second film, whole, in the portrait shape it
 * was shot in.
 *
 * It comes straight after the hero, which ends on a film of its own, so the
 * words lead on a phone and the film follows at the full width of the card.
 * On desktop the words and button share the left column and the film stands
 * on the right.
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
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 400px)' },
            gridTemplateAreas: {
              xs: '"words" "film" "cta"',
              md: '"words film" "cta film"',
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

          <Box sx={{ gridArea: 'film', aspectRatio: '9 / 16', width: '100%', maxWidth: { sm: 400 }, justifySelf: 'center' }}>
            <LazyVideo
              src="/media/cafe-tuesday.mp4"
              poster="/media/cafe-tuesday-poster.webp"
              label={t.video.label}
              sizes="(max-width: 600px) 90vw, 400px"
            />
          </Box>

          <Box sx={{ gridArea: 'cta', alignSelf: 'start', justifySelf: { xs: 'center', md: 'start' } }}>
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
