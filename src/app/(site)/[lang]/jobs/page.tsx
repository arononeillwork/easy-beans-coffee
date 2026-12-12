import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import { LANGS, isLang } from '@/i18n/config';
import { applyRoutes } from '@/features/jobs/agentJobs';
import { jobsCopy } from '@/features/jobs/copy';
import { HowToApply } from '@/features/jobs/HowToApply';
import { JOBS_ON_SITE } from '@/features/jobs/onSite';
import { ApplyForm } from '@/features/jobs/client/ApplyForm';
import { getAgentJobs } from '@/server/businessAgent/jobsFeed';
import { jobContact } from '@/server/businessAgent/jobContact';
import { brand, radius, shadow } from '@/theme/brand';

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

/** The jobs come from the Business Agent; re-read with its feed, a minute at a time. */
export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const copy = jobsCopy(lang);
  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: { canonical: `/${lang}/jobs`, languages: { es: '/es/jobs', en: '/en/jobs' } },
  };
}

/**
 * Jobs: a plain way to send us a CV. The page lists no openings, whatever the
 * Business Agent (or the site's standing Barista job) has: an opening's own
 * page, /jobs/[id], still works for a poster's QR code. Here there is a form
 * that takes a CV for whatever comes up next, and the other ways to apply.
 */
export default async function JobsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  // Jobs are off for now (src/features/jobs/onSite.ts): anyone with an old link lands on the home page.
  if (!JOBS_ON_SITE) redirect(`/${lang}`);
  const copy = jobsCopy(lang);
  const feed = await getAgentJobs();
  const routes = applyRoutes(await jobContact(feed), null, lang);

  return (
    <Container maxWidth="md" sx={{ pt: { xs: 5, md: 8 }, pb: { xs: 8, md: 12 } }}>
      <Typography variant="h1" sx={{ fontSize: 'clamp(2rem, 6vw, 3rem)', lineHeight: 1.05, mb: 1.5 }}>{copy.title}</Typography>
      <Typography sx={{ color: brand.ink70, fontSize: '1.1rem', maxWidth: 620, mb: { xs: 4, md: 5 } }}>{copy.intro}</Typography>

      <Box id="apply" sx={{ scrollMarginTop: 120, bgcolor: brand.white, borderRadius: `${radius.xl}px`, boxShadow: shadow.soft, p: { xs: 2.5, sm: 4 } }}>
        <Typography variant="h2" sx={{ fontSize: '1.6rem', mb: 0.5 }}>{copy.form.titleGeneral}</Typography>
        <Typography sx={{ color: brand.ink70, mb: 3 }}>{copy.form.quick}</Typography>
        <ApplyForm lang={lang} copy={copy.form} jobs={[]} accept={feed.apply.cv_accept} />
      </Box>
      <HowToApply copy={copy} routes={routes} />
    </Container>
  );
}
