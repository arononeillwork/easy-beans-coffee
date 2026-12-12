import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import { isLang, localePath, type Lang } from '@/i18n/config';
import { applyRoutes, descriptionIn, isJobId, jobDate, jobFacts, paragraphs, type AgentJob } from '@/features/jobs/agentJobs';
import { fill, jobsCopy } from '@/features/jobs/copy';
import { HowToApply } from '@/features/jobs/HowToApply';
import { JOBS_ON_SITE } from '@/features/jobs/onSite';
import { ApplyForm } from '@/features/jobs/client/ApplyForm';
import { getAgentJobs } from '@/server/businessAgent/jobsFeed';
import { jobContact } from '@/server/businessAgent/jobContact';
import { bandGround, brand, radius, shadow } from '@/theme/brand';

export const revalidate = 60;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://easybeans.es';

async function findJob(id: string): Promise<AgentJob | null> {
  if (!isJobId(id)) return null;
  return (await getAgentJobs()).jobs.find((j) => j.id === id) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLang(lang)) return {};
  const job = await findJob(id);
  const copy = jobsCopy(lang);
  if (!job) return { title: copy.metaTitle, robots: { index: false } };
  return {
    title: `${job.title} · ${copy.metaTitle}`,
    description: paragraphs(descriptionIn(job.description, lang))[0]?.slice(0, 160) ?? copy.metaDescription,
    alternates: { canonical: `/${lang}/jobs/${id}`, languages: { es: `/es/jobs/${id}`, en: `/en/jobs/${id}` } },
  };
}

/** schema.org JobPosting, so the job can show in Google's job search. */
function jobPostingLd(job: AgentJob, lang: Lang, address: string | null) {
  const employment: Record<AgentJob['contract'], string | string[]> = {
    permanent: 'FULL_TIME', part_time: 'PART_TIME', part_or_full_time: ['FULL_TIME', 'PART_TIME'], seasonal: 'TEMPORARY', temporary: 'TEMPORARY', internship: 'INTERN',
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: (descriptionIn(job.description, lang) ?? job.title).replace(/\n/g, '<br>'),
    datePosted: job.opened_on,
    ...(job.closes_on ? { validThrough: `${job.closes_on}T23:59:59+01:00` } : {}),
    employmentType: employment[job.contract],
    hiringOrganization: { '@type': 'Organization', name: 'Easy Beans Coffee', sameAs: siteUrl, logo: `${siteUrl}/logo.png` },
    jobLocation: {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', streetAddress: address ?? 'C. Pizarro, 8', addressLocality: 'San Pedro de Alcántara', postalCode: '29670', addressRegion: 'Málaga', addressCountry: 'ES' },
    },
    directApply: true,
    url: `${siteUrl}/${lang}/jobs/${job.id}`,
  };
}

/**
 * One job, straight to the point: what it is and an "Apply now" button, the
 * owner's description, then the form, with the other ways to apply (each
 * saying it's for this job) as a row of buttons under it.
 */
export default async function JobPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  // Jobs are off for now (src/features/jobs/onSite.ts): a poster's QR code lands on the home page.
  if (!JOBS_ON_SITE) redirect(`/${lang}`);
  const copy = jobsCopy(lang);
  const feed = await getAgentJobs();
  const job = isJobId(id) ? feed.jobs.find((j) => j.id === id) ?? null : null;
  const contact = await jobContact(feed);

  // Filled or taken off the website: say so, and still take a CV.
  if (!job) {
    return (
      <Container maxWidth="sm" data-testid="job-gone" sx={{ py: { xs: 8, md: 12 }, textAlign: 'center' }}>
        <Typography variant="h1" sx={{ fontSize: 'clamp(1.8rem, 6vw, 2.6rem)', mb: 2 }}>{copy.form.errors.job_closed}</Typography>
        <Button component={Link} href={localePath(lang, '/jobs')} variant="contained">{copy.back}</Button>
      </Container>
    );
  }

  const routes = applyRoutes(contact, job, lang);
  const description = descriptionIn(job.description, lang);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingLd(job, lang, contact.address)).replace(/</g, '\\u003c') }} />
      <Box sx={{ background: bandGround(brand.rosePinkTint), pt: { xs: 4, md: 6 }, pb: { xs: 5, md: 7 } }}>
        <Container maxWidth="md">
          <Button component={Link} href={localePath(lang, '/jobs')} startIcon={<ArrowBackRoundedIcon />} size="small" sx={{ mb: 2, color: brand.ink70 }}>{copy.back}</Button>
          <Typography variant="overline" sx={{ display: 'block', color: brand.rosePinkDeep, letterSpacing: '0.12em' }}>{copy.hiring}</Typography>
          <Typography variant="h1" data-testid="job-title" sx={{ fontSize: 'clamp(2.2rem, 7vw, 3.6rem)', lineHeight: 1.05, mb: 1.5 }}>{job.title}</Typography>
          <Typography sx={{ color: brand.ink70, fontSize: '1.1rem' }}>{jobFacts(job, lang).join(' · ')}</Typography>
          {job.closes_on && <Typography sx={{ color: brand.rosePinkDeep, mt: 0.5, fontWeight: 600 }}>{fill(copy.closes, { date: jobDate(job.closes_on, lang) })}</Typography>}
          <Button href="#apply" variant="contained" size="large" endIcon={<ArrowDownwardRoundedIcon />} data-testid="job-apply-now" sx={{ mt: 3 }}>{copy.applyNow}</Button>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ pb: { xs: 8, md: 12 } }}>
        {description && (
          <Box sx={{ mb: 6, maxWidth: 640 }} data-testid="job-description">
            {paragraphs(description).map((p, i) => {
              // "What you'll do:" over a list reads as its heading.
              const [first, ...rest] = p.split('\n');
              const label = rest.length > 0 && first.trim().endsWith(':');
              return (
                <Typography key={i} sx={{ mb: 2, whiteSpace: 'pre-line', fontSize: '1.05rem' }}>
                  {label ? <><Box component="strong" sx={{ fontWeight: 600 }}>{first}</Box>{'\n'}{rest.join('\n')}</> : p}
                </Typography>
              );
            })}
          </Box>
        )}

        <Box id="apply" sx={{ scrollMarginTop: 120, bgcolor: brand.white, borderRadius: `${radius.xl}px`, boxShadow: shadow.soft, p: { xs: 2.5, sm: 4 } }}>
          <Typography variant="h2" sx={{ fontSize: '1.6rem', mb: 0.5 }}>{copy.form.title}</Typography>
          <Typography sx={{ color: brand.ink70, mb: 3 }}>{copy.form.quick}</Typography>
          <ApplyForm lang={lang} copy={copy.form} jobs={[{ id: job.id, title: job.title }]} jobId={job.id}
            accept={feed.apply.cv_accept} />
        </Box>
        <HowToApply copy={copy} routes={routes} />
      </Container>
    </>
  );
}
