import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LANGS, isLang } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionary';
import { getPriceBookOrEmpty } from '@/server/square/priceCache';
import { MenuList } from '@/features/menu/list/MenuList';

/**
 * Regenerated every five minutes at the edge, like the drink studio: an item
 * added, taken off or repriced in the Business Agent is here within a few.
 * See server/square/priceCache.
 */
export const revalidate = 300;

/** Both locales prerender — the price book is the only request-shaped input. */
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  // /menu redirects here, and the receipts' QR code lands here: this is the menu.
  return {
    title: t.menuPage.eyebrow,
    description: `${t.menuList.intro} ${t.order.subtitle}`,
    alternates: {
      canonical: `/${lang}/order`,
      languages: { es: '/es/order', en: '/en/order' },
    },
  };
}

/**
 * The menu, as a list: every category the café keeps in the Business Agent,
 * every item and today's price, from the same price book as the drink studio
 * (features/menu/list). It is what the QR code on the receipts opens, so it is
 * built to be read on a phone. Ordering for collection is the drink studio at
 * /order/collect, one tap from anywhere on this page.
 */
export default async function MenuPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const prices = await getPriceBookOrEmpty();

  return <MenuList initialPrices={prices} />;
}
