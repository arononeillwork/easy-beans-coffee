import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LANGS, isLang } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionary';
import { getPriceBookOrEmpty } from '@/server/square/priceCache';
import { MenuView } from '@/features/menu/client/MenuView';

/**
 * The board's look is local, so nothing here waits on Square to draw a menu.
 * What is regenerated is what the Business Agent lists and the price column:
 * every five minutes at the edge, so an item added or taken off in the agent
 * is here within a few. See server/square/priceCache.
 */
export const revalidate = 300;

/** Both locales prerender — the catalog is the only request-shaped input. */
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
  return {
    title: t.order.title,
    description: `${t.menuPage.headline} ${t.order.subtitle}`,
    alternates: {
      canonical: `/${lang}/order/collect`,
      languages: { es: '/es/order/collect', en: '/en/order/collect' },
    },
  };
}

/**
 * Ordering for collection: the drink studio.
 *
 * The menu itself is a list at /order (what the receipts' QR code opens); a
 * line there opens this page on that item (`?drink=<id>`, read by the studio).
 * What we serve, how it is described and how it is photographed ships with the
 * site (features/menu, public/media/drinks); Square and the Business Agent say
 * what it costs, handed down already resolved so the page prerenders with
 * prices in the HTML. An unreachable Square costs the numbers, never the menu.
 * Payment still happens on Square-hosted checkout, and packaged goods still
 * live at /shop.
 */
export default async function CollectPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const prices = await getPriceBookOrEmpty();

  return <MenuView initialPrices={prices} />;
}
