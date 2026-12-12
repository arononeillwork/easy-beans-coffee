import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JOBS_ON_SITE } from '@/features/jobs/onSite';
import { PosterPage, type PosterSearch } from '@/features/jobs/poster/PosterPage';
import { getAgentJobs } from '@/server/businessAgent/jobsFeed';
import { jobContact } from '@/server/businessAgent/jobContact';

export const metadata: Metadata = { title: 'We’re hiring poster · Easy Beans Coffee' };

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://easybeans.es').replace(/\/$/, '');
const shortHost = siteUrl.replace(/^https?:\/\/(www\.)?/, '');

/**
 * A general "we're hiring" window poster, for no job in particular: its code
 * opens the jobs page, where every opening and every way to apply is. What's
 * wanted is `?title=` (Baristas unless said).
 */
export default async function HiringPosterPage({ searchParams }: { searchParams: Promise<PosterSearch> }) {
  if (!JOBS_ON_SITE) notFound();
  const search = await searchParams;
  const contact = await jobContact(await getAgentJobs());
  const lang = search.langs === 'en' ? 'en' : 'es';
  const title = typeof search.title === 'string' ? search.title.slice(0, 40) : null;
  return (
    <PosterPage search={search} job={null} title={title} qrUrl={`${siteUrl}/${lang}/jobs?src=poster`} shortUrl={`${shortHost}/jobs`}
      contact={{ email: contact.email, instagram: contact.instagram, whatsapp: contact.whatsapp }} />
  );
}
