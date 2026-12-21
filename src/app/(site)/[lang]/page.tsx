import { notFound } from 'next/navigation';
import { HomeHero } from '@/components/home/HomeHero';
import { CafeFilm } from '@/components/home/CafeFilm';
import { CanBand } from '@/components/home/CanBand';
import { InstagramGrid } from '@/components/home/InstagramGrid';
import { VisitSection } from '@/components/home/VisitSection';
import { isLang } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionary';
import { getCafeDetails } from '@/server/businessAgent/detailsFeed';
import { getCafeReviews } from '@/server/businessAgent/reviewsFeed';

/**
 * Five blocks, each carrying live data where it has any, all of it from the
 * Business Agent (the café's back office): open/closed, the address and
 * WhatsApp, the Instagram posts and the Google rating. Copy is kept to what a
 * visitor needs to act. The menu is a click away (the hero's "See the menu"
 * and the header), so it has no block here. (The coffee club is in the header,
 * on every page.)
 */
export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  const [reviews, details] = await Promise.all([getCafeReviews(), getCafeDetails()]);

  return (
    <>
      <HomeHero t={t} lang={lang} />
      <CafeFilm t={t} />
      <CanBand t={t} />
      <InstagramGrid t={t} />
      <VisitSection t={t} lang={lang} reviews={reviews} details={details} />
    </>
  );
}
