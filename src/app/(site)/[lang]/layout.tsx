import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import Box from '@mui/material/Box';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { Providers } from '@/app/providers';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { FirstVisitPopup } from '@/components/marketing/FirstVisitPopup';
import { NewsletterTopicsProvider } from '@/components/marketing/NewsletterTopics';
import { topicsFor } from '@/features/newsletter/agentTopics';
import { Analytics } from '@/features/analytics/client/Analytics';
import { CartProvider } from '@/features/order/client/CartProvider';
import { CartDrawer } from '@/features/order/client/CartDrawer';
import { LANGS, isLang } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionary';
import { getAgentClub } from '@/server/businessAgent/clubFeed';
import { jobsOnWebsite } from '@/server/businessAgent/jobsFeed';
import { getAgentTopics } from '@/server/businessAgent/topicsFeed';
import { brand } from '@/theme/brand';
import { fontVariables } from '@/theme/fonts';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://easybeans.es';

/**
 * No page of the site is worth more than a minute of a function. Every outside
 * call has its own, shorter limit (src/server/timedFetch.ts); this is the
 * backstop, so one that slips through costs 60 seconds rather than Vercel's 300.
 */
export const maxDuration = 60;

/** Both locales are prerendered at build time — nothing here is request-dependent. */
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export const viewport: Viewport = {
  themeColor: brand.cream,
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);

  return {
    metadataBase: new URL(siteUrl),
    title: { default: t.meta.title, template: '%s · Easy Beans Coffee' },
    description: t.meta.description,
    // The Easy Beans roundel, cut from src/assets/logo.png.
    icons: {
      icon: [
        { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' },
        { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { url: '/favicon.png', sizes: '512x512', type: 'image/png' },
      ],
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
    },
    // Google Search Console ownership — carried over from the old index.html,
    // where both tags were added. Removing either un-verifies that property.
    verification: {
      google: ['5wJ6LO5FE6k_gqdzrvbkLb5FzkO04-RaXGdRm29dw_s', 'XtRjZ4pGpzk3aWLANTGvWxNBSlYAQaINMgPgsSIRYTk'],
    },
    alternates: {
      canonical: `/${lang}`,
      languages: { es: '/es', en: '/en' },
    },
    openGraph: {
      type: 'website',
      siteName: 'Easy Beans Coffee',
      locale: lang === 'en' ? 'en_IE' : 'es_ES',
      alternateLocale: lang === 'en' ? 'es_ES' : 'en_IE',
      // JPEG at the OG spec ratio — not every scraper accepts WebP.
      images: [{ url: '/media/og-hero.jpg', width: 1200, height: 630 }],
    },
  };
}

/**
 * Root layout for the public site. Admin has its own (see `(admin)/admin`)
 * because it ships a separate theme and never needs the café shell.
 */
export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang);
  // The header's "Join the club" shows while the café has a club in the Business Agent.
  // The subscribe popup's topics, as set up in the Business Agent (Website &
  // SEO → Newsletter sign-ups); the site's own list while it can't be read.
  // Jobs is in the header and footer while the agent lists a job on the website.
  const [club, agentTopics, hasJobs] = await Promise.all([getAgentClub(), getAgentTopics(), jobsOnWebsite()]);
  const hasClub = club !== null;
  const topics = topicsFor(agentTopics, lang, t.popup.interests);

  return (
    <html lang={lang} className={fontVariables}>
      <body>
        <AppRouterCacheProvider>
          <Providers lang={lang} t={t}>
            <NewsletterTopicsProvider topics={topics}>
              <CartProvider>
                <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
                  {/* Banner and header stay pinned together at the top of every
                      page, so the offer is always one tap away. */}
                  <Box
                    sx={{
                      position: 'sticky',
                      top: 0,
                      // theme.zIndex.appBar; a number, as this is a server component.
                      zIndex: 1100,
                    }}
                  >
                    <AnnouncementBar />
                    <Header hasClub={hasClub} hasJobs={hasJobs} />
                  </Box>
                  <Box component="main" sx={{ flexGrow: 1 }}>
                    {children}
                  </Box>
                  <Footer t={t} lang={lang} hasJobs={hasJobs} />
                  <FirstVisitPopup />
                  <CartDrawer />
                  <Analytics />
                </Box>
              </CartProvider>
            </NewsletterTopicsProvider>
          </Providers>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
