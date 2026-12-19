import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { forWebsite } from '@/features/menu/agentMenu';
import { MenuSheets } from '@/features/menu/sheet/MenuSheets';
import { menuSheets } from '@/features/menu/sheet/menuSheet';
import { LANGS, isLang } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionary';
import { getAgentMenu } from '@/server/businessAgent/menuFeed';
import { isExcludedName } from '@/server/square/catalogFilters';
import { getPriceBookOrEmpty } from '@/server/square/priceCache';

/**
 * The menu as the Business Agent has it, read the way the collection page
 * (/order) reads it: the agent's menu feed (kept five minutes), with what the
 * owner ticked for the website and less the counter-only entries. A change on
 * the agent's Menu page is here within five minutes, no deploy. Square adds
 * what's sold out and each extra's own price. See features/menu/sheet.
 */
export const revalidate = 300;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang).menuSheet;
  return {
    title: t.title,
    description: t.metaDescription,
    alternates: {
      canonical: `/${lang}/menu`,
      languages: { es: '/es/menu', en: '/en/menu' },
    },
  };
}

/**
 * The café's menu, laid out like its printed menu: drinks, smoothies and bakes,
 * food and tostadas, with today's prices and the allergen dots. Ordering for
 * collection is its own page, /order.
 */
export default async function MenuPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [menu, book] = await Promise.all([getAgentMenu(), getPriceBookOrEmpty()]);
  const sheets = menuSheets({ menu: forWebsite(menu), book, hidden: (name) => isExcludedName(name) });

  return <MenuSheets sheets={sheets} lang={lang} t={getDictionary(lang).menuSheet} />;
}
