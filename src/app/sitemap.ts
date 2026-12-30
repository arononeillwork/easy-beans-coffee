import type { MetadataRoute } from 'next';
import { LANGS } from '@/i18n/config';
import { RETAIL_COLLECTIONS } from '@/features/shop/retail';
import { jobsOnWebsite } from '@/server/businessAgent/jobsFeed';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://easybeans.es';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  // /jobs only while the Business Agent has a job on the website.
  const jobs = await jobsOnWebsite();
  // Product pages are omitted: the catalog is live, so a static sitemap would
  // advertise items that may already be off sale.
  const paths = [
    '',
    '/menu',
    '/order',
    '/club',
    '/shop',
    ...RETAIL_COLLECTIONS.map((slug) => `/shop/${slug}`),
    '/about',
    ...(jobs ? ['/jobs'] : []),
    '/competition',
    '/competition-terms',
    '/cookies',
  ];

  return LANGS.flatMap((lang) =>
    paths.map((path) => ({
      url: `${siteUrl}/${lang}${path}`,
      lastModified: now,
      changeFrequency:
        path === '/menu' || path === '/order' || path.startsWith('/shop')
          ? ('weekly' as const)
          : ('monthly' as const),
      priority: path === '' ? 1 : 0.7,
      // Each URL advertises its counterpart so search engines pair the locales.
      alternates: {
        languages: Object.fromEntries(
          LANGS.map((code) => [code, `${siteUrl}/${code}${path}`]),
        ),
      },
    })),
  );
}
