import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import type { SiteContent } from '@/i18n/content/en';
import { brand, radius } from '@/theme/brand';
import { LazyVideo } from './LazyVideo';

/**
 * The café on a normal day: the second film, whole, in the portrait shape it
 * was shot in.
 *
 * It comes straight after the hero, which ends on a film of its own, so the
 * words lead on a phone and the film follows at the full width of the card.
 * On desktop the words stand in the left column, centred on the film at the
 * right.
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
            columnGap: { md: 8 },
            rowGap: 3,
          }}
        >
          <Box sx={{ alignSelf: { md: 'center' }, pt: { xs: 1, sm: 0 } }}>
            <Typography id="film-title" variant="h2" sx={{ fontSize: { xs: 'clamp(2rem, 9vw, 2.75rem)', md: 'clamp(2.75rem, 4.4vw, 4rem)' }, maxWidth: '13ch' }}>
              {t.video.headline}
            </Typography>
            <Typography sx={{ mt: 2, fontSize: { md: '1.125rem' }, color: brand.ink70, maxWidth: '38ch' }}>{t.video.body}</Typography>
          </Box>

          <Box sx={{ aspectRatio: '9 / 16', width: '100%', maxWidth: { sm: 400 }, justifySelf: 'center' }}>
            <LazyVideo
              src="/media/cafe-tuesday.mp4"
              poster="/media/cafe-tuesday-poster.webp"
              label={t.video.label}
              sizes="(max-width: 600px) 90vw, 400px"
            />
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
