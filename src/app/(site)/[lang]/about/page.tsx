import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { isLang } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionary';
import { brand, radius } from '@/theme/brand';
import { BELOW_HEADER } from '@/theme/layout';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  return {
    title: t.story.title,
    description: t.story.body,
    alternates: {
      canonical: `/${lang}/about`,
      languages: { es: '/es/about', en: '/en/about' },
    },
  };
}

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);

  return (
    // One screen on a laptop: the headline scales with the window's height as
    // well as its width, and the photo takes whatever height is left.
    <Container
      maxWidth="lg"
      sx={{
        pt: { xs: 4, md: 3 },
        pb: { xs: 9, md: 3 },
        minHeight: BELOW_HEADER,
        display: { md: 'flex' },
        alignItems: { md: 'stretch' },
      }}
    >
      <Box sx={{ display: 'grid', width: '100%', gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' }, gridTemplateRows: { md: 'minmax(0, 1fr)' }, gap: { xs: 5, md: 8 }, alignItems: { xs: 'end', md: 'center' } }}>
        <Stack spacing={{ xs: 3, md: 'clamp(1rem, 3vh, 2rem)' }}>
          <Typography variant="h1" sx={{ fontSize: { xs: 'clamp(2.5rem, 11vw, 3.75rem)', md: 'clamp(2.75rem, min(6vw, 10.5vh), 5.5rem)' }, lineHeight: 0.98, letterSpacing: '-0.04em', maxWidth: '12ch' }}>
            {t.story.headline.split(t.story.headlineCoffee).flatMap((part, i) =>
              i === 0 ? [part] : [<Box key={i} component="span" sx={{ color: brand.coffee }}>{t.story.headlineCoffee}</Box>, part],
            )}
          </Typography>
          {t.story.paragraphs.map((p) => (
            <Typography key={p.slice(0, 24)} sx={{ fontSize: { xs: '1.0625rem', md: '1.1875rem' }, color: brand.ink70, maxWidth: '40ch' }}>
              {p}
            </Typography>
          ))}
        </Stack>
        <Box sx={{ position: 'relative', aspectRatio: { xs: '4 / 5', md: 'auto' }, height: { md: '100%' }, minHeight: { md: 0 }, borderRadius: `${radius.xl}px`, overflow: 'hidden' }}>
          <Image src="/media/terrace.webp" alt={t.story.photoAlt} fill priority sizes="(max-width: 900px) 100vw, 42vw" style={{ objectFit: 'cover' }} />
        </Box>
      </Box>
    </Container>
  );
}
