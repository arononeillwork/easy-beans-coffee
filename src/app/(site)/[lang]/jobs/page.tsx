import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import { LANGS, isLang, localePath } from '@/i18n/config';
import { applyRoutes, jobDate, jobFacts } from '@/features/jobs/agentJobs';
import { fill, jobsCopy } from '@/features/jobs/copy';
import { HowToApply } from '@/features/jobs/HowToApply';
import { ApplyForm } from '@/features/jobs/client/ApplyForm';
import { getAgentJobs } from '@/server/businessAgent/jobsFeed';
import { jobContact } from '@/server/businessAgent/jobContact';
import { bandGround, brand, radius, shadow } from '@/theme/brand';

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
 * Work with us: the café's open jobs (each one the owner switches "On our
 * website" in the Business Agent's Hiring page), every way to apply, and a
 * form that takes a CV for any job or for the next one.
 */
export default async function JobsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const copy = jobsCopy(lang);
  const feed = await getAgentJobs();
  const jobs = feed?.jobs ?? [];
  const routes = applyRoutes(await jobContact(feed), null, lang);

  return (
    <>
      <Box sx={{ background: bandGround(brand.rosePinkTint), pt: { xs: 6, md: 10 }, pb: { xs: 6, md: 8 } }}>
        <Container maxWidth="md">
          <Typography variant="overline" sx={{ color: brand.rosePinkDeep, letterSpacing: '0.12em' }}>{copy.eyebrow}</Typography>
          <Typography variant="h1" sx={{ fontSize: 'clamp(2.2rem, 7vw, 3.6rem)', lineHeight: 1.05, mb: 2 }}>{copy.title}</Typography>
          <Typography sx={{ color: brand.ink70, fontSize: '1.1rem', maxWidth: 620 }}>{copy.intro}</Typography>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ pb: { xs: 8, md: 12 } }}>
        <Typography variant="h2" sx={{ fontSize: '1.6rem', mb: 2 }}>{copy.openTitle}</Typography>
        {jobs.length === 0 ? (
          <Box data-testid="jobs-none" sx={{ bgcolor: brand.white, borderRadius: `${radius.lg}px`, boxShadow: shadow.hairline, p: 3, mb: 6 }}>
            <Typography sx={{ fontWeight: 600, mb: 0.5 }}>{copy.none}</Typography>
            <Typography sx={{ color: brand.ink70 }}>{copy.noneBody}</Typography>
          </Box>
        ) : (
          <Box component="ul" data-testid="jobs-list" sx={{ listStyle: 'none', p: 0, m: 0, mb: 6, display: 'grid', gap: 2 }}>
            {jobs.map((job) => (
              <Box component="li" key={job.id} sx={{ bgcolor: brand.white, borderRadius: `${radius.lg}px`, boxShadow: shadow.hairline, p: { xs: 2.5, sm: 3 },
                display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, alignItems: { sm: 'center' } }}>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="h3" sx={{ fontSize: '1.35rem', mb: 0.5 }}>{job.title}</Typography>
                  <Typography variant="body2" sx={{ color: brand.ink70 }}>{jobFacts(job, lang).join(' · ')}</Typography>
                  {job.closes_on && <Typography variant="body2" sx={{ color: brand.rosePinkDeep, mt: 0.5 }}>{fill(copy.closes, { date: jobDate(job.closes_on, lang) })}</Typography>}
                </Box>
                <Button component={Link} href={localePath(lang, `/jobs/${job.id}`)} variant="contained">{copy.see}</Button>
              </Box>
            ))}
          </Box>
        )}

        <Typography variant="h2" sx={{ fontSize: '1.6rem', mb: 1 }}>{copy.howTitle}</Typography>
        <Typography sx={{ color: brand.ink70, mb: 3 }}>{copy.howIntro}</Typography>
        <HowToApply copy={copy} routes={routes} />

        <Box id="apply" sx={{ scrollMarginTop: 120, mt: 6, bgcolor: brand.white, borderRadius: `${radius.xl}px`, boxShadow: shadow.soft, p: { xs: 2.5, sm: 4 } }}>
          <Typography variant="h2" sx={{ fontSize: '1.6rem', mb: 0.5 }}>{jobs.length ? copy.form.title : copy.form.titleGeneral}</Typography>
          {!jobs.length && <Typography sx={{ color: brand.ink70, mb: 2 }}>{copy.general.body}</Typography>}
          <Box sx={{ mt: 2 }}>
            <ApplyForm lang={lang} copy={copy.form} jobs={jobs.map((j) => ({ id: j.id, title: j.title }))}
              accept={feed?.apply.cv_accept ?? '.pdf,.doc,.docx,image/*'} />
          </Box>
        </Box>
      </Container>
    </>
  );
}
