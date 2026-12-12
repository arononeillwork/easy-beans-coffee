import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isJobId } from '@/features/jobs/agentJobs';
import { JOBS_ON_SITE } from '@/features/jobs/onSite';
import { PosterPage, type PosterSearch } from '@/features/jobs/poster/PosterPage';
import { getAgentJobs } from '@/server/businessAgent/jobsFeed';
import { jobContact } from '@/server/businessAgent/jobContact';

export const metadata: Metadata = { title: 'Window poster · Easy Beans Coffee' };

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://easybeans.es').replace(/\/$/, '');
const shortHost = siteUrl.replace(/^https?:\/\/(www\.)?/, '');

/**
 * The window poster for one job, linked from the job on the Business Agent's
 * Hiring page ("Print a poster for the window"). Its code opens the job's page
 * here, in the poster's language (Spanish for a bilingual one).
 */
export default async function JobPosterPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<PosterSearch>;
}) {
  const { id } = await params;
  const search = await searchParams;
  if (!JOBS_ON_SITE || !isJobId(id)) notFound();
  const feed = await getAgentJobs();
  const job = feed.jobs.find((j) => j.id === id);
  if (!job) notFound();
  const contact = await jobContact(feed);
  const lang = search.langs === 'en' ? 'en' : 'es';
  return (
    <PosterPage search={search} job={job} qrUrl={`${siteUrl}/${lang}/jobs/${job.id}?src=poster`} shortUrl={`${shortHost}/jobs`}
      contact={{ email: contact.email, instagram: contact.instagram, whatsapp: contact.whatsapp }} />
  );
}
