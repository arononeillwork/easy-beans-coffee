'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Box from '@mui/material/Box';
import { useLanguage } from '@/i18n/LanguageProvider';
import { LANGS, isLang, type Lang } from '@/i18n/config';
import { brand, motion } from '@/theme/brand';
import { Flag } from '@/components/icons/Flags';

const NAMES: Record<Lang, string> = { es: 'Español', en: 'English' };

/**
 * Switching language is a navigation, not state: `/es/menu` ↔ `/en/menu`.
 * That is what lets both locales be prerendered and cached as static HTML.
 *
 * Shown as flags, on the bar on a computer and on a phone alike; each flag's
 * language name is its label and tooltip.
 */
export function LangToggle() {
  const { lang } = useLanguage();
  const pathname = usePathname();

  return (
    <Box
      component="nav"
      aria-label="Language"
      // Language names are already in their own language; never translate them.
      translate="no"
      sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
    >
      {LANGS.map((code) => {
        const current = code === lang;
        return (
          <Box
            key={code}
            component={Link}
            href={swapLocale(pathname, code)}
            hrefLang={code}
            lang={code}
            aria-label={NAMES[code]}
            aria-current={current ? 'true' : undefined}
            title={NAMES[code]}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              p: '3px',
              borderRadius: 999,
              textDecoration: 'none',
              boxShadow: current ? `0 0 0 2px ${brand.rosePink}` : 'none',
              opacity: current ? 1 : 0.55,
              transition: `opacity ${motion.fast} linear, box-shadow ${motion.fast} linear`,
              '&:hover': { opacity: 1 },
            }}
          >
            <Flag lang={code} size={22} />
          </Box>
        );
      })}
    </Box>
  );
}

/** `/en/shop/beans` + `es` → `/es/shop/beans`. Falls back to the locale root. */
function swapLocale(pathname: string, next: Lang): string {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length > 0 && isLang(segments[0])) {
    segments[0] = next;
    return `/${segments.join('/')}`;
  }
  return `/${next}`;
}
