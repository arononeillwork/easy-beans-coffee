import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ViewItem } from '@/features/analytics/client/ViewItem';
import { clubItem } from '@/features/analytics/events';
import { clubHoursLines, clubHoursText, clubOfferLine, clubSmallPrint } from '@/features/club/agentClub';
import { JoinClubButton } from '@/features/club/client/JoinClubButton';
import { LANGS, isLang, localePath } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionary';
import { getAgentClub } from '@/server/businessAgent/clubFeed';
import { brand, radius, shadow } from '@/theme/brand';

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  // A club of so many a day, or a month, says so in search results too.
  const club = (await getAgentClub())?.club;
  const description = !club || club.unlimited || club.period === 'week' ? t.club.metaDescription
    : club.period === 'day' ? t.club.metaDescriptionDaily : t.club.metaDescriptionMonthly;
  return {
    title: t.nav.club,
    description,
    alternates: {
      canonical: `/${lang}/club`,
      languages: { es: '/es/club', en: '/en/club' },
    },
  };
}

/** The weekdays' times and the weekend's, a line each, with the times lined up. */
function TimeLines({ lines }: { lines: { days: string; times: string }[] }) {
  return lines.map((line) => (
    <Typography key={line.days} data-testid="club-times" sx={{ fontSize: 'inherit', display: 'flex' }}>
      <Box component="span" sx={{ minWidth: '5.25em', fontWeight: 600, color: brand.ink, '&::first-letter': { textTransform: 'uppercase' } }}>
        {line.days}
      </Box>{' '}
      <span>{line.times}</span>
    </Typography>
  ));
}

/**
 * Selling the coffee club: what it gives and costs, how it works, and the way to
 * join. The offer is the Business Agent's (re-read every minute or so); with no
 * club there, or the agent never read, the page says it isn't available.
 */
export default async function ClubPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  const copy = t.club;
  const club = (await getAgentClub())?.club;

  if (!club) {
    return (
      <Container maxWidth="sm" data-testid="club-unavailable" sx={{ py: { xs: 8, md: 14 }, textAlign: 'center' }}>
        <Typography variant="h1" sx={{ fontSize: 'clamp(2rem, 6vw, 3rem)', mb: 2 }}>
          {copy.unavailable}
        </Typography>
        <Typography sx={{ color: brand.ink70, mb: 4 }}>{copy.unavailableBody}</Typography>
        <Button component={Link} href={localePath(lang, '/menu')} variant="outlined">
          {copy.unavailableCta}
        </Button>
      </Container>
    );
  }

  const n = club.coffees;
  // The last step says how often the coffee's free: once or n times a week, a day or a month, or whenever they come;
  // with set times, those too, from the agent like the small print's.
  const last = club.unlimited
    ? copy.freeUnlimited
    : club.period === 'day'
      ? n > 1 ? copy.freeDailyMany.replace('{n}', String(n)) : copy.freeDaily
      : club.period === 'month'
        ? n > 1 ? copy.freeMonthlyMany.replace('{n}', String(n)) : copy.freeMonthly
        : n > 1
          ? copy.freeMany.replace('{n}', String(n))
          : null;
  // Other times at weekends: a line each, here and in the small print, easier to read than one long sentence.
  const timeLines = club.hours && clubHoursLines(club.hours, lang);
  const hours = club.hours && !timeLines ? `${copy.freeFrom}\n${clubHoursText(club.hours, lang)}` : '';
  const steps = copy.steps.map((step, i) =>
    i === copy.steps.length - 1 ? { ...step, body: (last ?? step.body).replace('{hours}', hours) } : step,
  );

  return (
    <Container maxWidth="lg" sx={{ pt: { xs: 4, md: 7 }, pb: { xs: 9, md: 14 } }}>
      <ViewItem item={clubItem(club)} currency={club.currency} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' }, gap: { xs: 2, md: 8 }, alignItems: 'center' }}>
        <Stack spacing={{ xs: 2.5, md: 3 }} alignItems="flex-start" data-testid="club-offer">
          <Typography variant="h6" component="p" sx={{ color: brand.rosePinkDeep }}>
            {club.unlimited || club.period === 'week' ? copy.eyebrow : club.period === 'day' ? copy.eyebrowDaily : copy.eyebrowMonthly}
          </Typography>
          <Typography variant="h1" sx={{ fontSize: { xs: 'clamp(2.5rem, 11vw, 3.75rem)', md: 'clamp(3.5rem, 5.5vw, 5rem)' }, lineHeight: 1, letterSpacing: '-0.035em' }}>
            {club.name}
          </Typography>
          <Typography sx={{ fontSize: { xs: '1.375rem', md: '1.75rem' }, fontWeight: 600, lineHeight: 1.3 }}>
            {clubOfferLine(club, copy, lang)}
            {/* A club with set times: the times are in the small print, under this star. */}
            {club.hours && (
              <Box component="span" sx={{ color: brand.rosePinkDeep }}>
                *
              </Box>
            )}
          </Typography>

          {club.taking_members ? (
            <JoinClubButton club={club} resumeAfterSignIn />
          ) : (
            <Typography data-testid="club-closed" sx={{ fontWeight: 500, backgroundColor: brand.white, borderRadius: `${radius.pill}px`, px: 2.5, py: 1.25 }}>
              {copy.closed}
            </Typography>
          )}

          <Box sx={{ color: brand.ink70, fontSize: '0.875rem' }}>
            {timeLines ? (
              <Box data-testid="club-small-print">
                <Typography sx={{ fontSize: 'inherit' }}>{copy.anyCoffeeTimes}</Typography>
                <TimeLines lines={timeLines} />
              </Box>
            ) : (
              <Typography data-testid="club-small-print" sx={{ fontSize: 'inherit' }}>
                {clubSmallPrint(club, copy, lang)}
              </Typography>
            )}
            <Typography sx={{ fontSize: 'inherit' }}>{copy.cancel}</Typography>
          </Box>
        </Stack>

        {/* The cup alone, cut out so it stands on the page. Its height is what the screen has left:
            under the offer on a phone, beside it on a laptop, so the whole cup shows without scrolling. */}
        <Box data-testid="club-cup" sx={{ position: 'relative', width: '100%', height: { xs: 'clamp(190px, calc(100svh - 478px), 440px)', md: 'clamp(320px, calc(100svh - 220px), 600px)' } }}>
          <Image
            src="/media/club-cup.webp"
            alt={copy.photoAlt}
            fill
            priority
            sizes="(max-width: 899px) 360px, 490px"
            style={{ objectFit: 'contain' }}
          />
        </Box>
      </Box>

      <Box component="section" aria-labelledby="club-steps-title" sx={{ mt: { xs: 8, md: 12 } }}>
        <Typography id="club-steps-title" variant="h2" sx={{ mb: { xs: 3, md: 4 } }}>
          {copy.stepsTitle}
        </Typography>
        <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2 }}>
          {steps.map((step, i) => (
            <Box component="li" key={step.title} data-testid="club-step" sx={{ backgroundColor: brand.white, borderRadius: `${radius.xl}px`, boxShadow: shadow.soft, p: { xs: 3, md: 4 } }}>
              <Box aria-hidden sx={{ display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: '50%', backgroundColor: brand.rosePinkTint, color: brand.rosePinkDeep, fontWeight: 600, mb: 2 }}>
                {i + 1}
              </Box>
              <Typography variant="h4" component="h3" sx={{ mb: 0.75 }}>
                {step.title}
              </Typography>
              {/* The times start a line of their own. */}
              <Typography sx={{ color: brand.ink70, whiteSpace: 'pre-line' }}>{step.body}</Typography>
              {timeLines && i === steps.length - 1 && (
                <Box sx={{ color: brand.ink70, mt: 1 }}>
                  <TimeLines lines={timeLines} />
                </Box>
              )}
            </Box>
          ))}
        </Box>
      </Box>
    </Container>
  );
}
