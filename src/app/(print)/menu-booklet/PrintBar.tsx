'use client';

import { brand } from '@/theme/brand';

/**
 * The bar above the booklet on screen: language, prices, the print-shop
 * version, and Print. It is hidden on paper (see the page's print CSS).
 */
export function PrintBar({
  lang,
  bleed,
  prices,
  pages,
}: {
  lang: 'en' | 'es';
  bleed: boolean;
  prices: boolean;
  pages: number;
}) {
  const link = (next: Partial<{ lang: string; bleed: boolean; prices: boolean }>) => {
    const p = new URLSearchParams();
    const l = next.lang ?? lang;
    if (l !== 'en') p.set('lang', l);
    if (next.bleed ?? bleed) p.set('bleed', '1');
    if (next.prices ?? prices) p.set('prices', '1');
    const q = p.toString();
    return q ? `?${q}` : '?';
  };

  const pill = (active: boolean): React.CSSProperties => ({
    padding: '6px 12px',
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
    textDecoration: 'none',
    color: active ? brand.white : brand.ink,
    background: active ? brand.rosePinkDeep : brand.white,
    border: `1px solid ${active ? brand.rosePinkDeep : brand.ink12}`,
  });

  return (
    <nav
      className="print-bar"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        padding: '10px 16px',
        background: brand.cream,
        borderBottom: `1px solid ${brand.ink12}`,
        fontSize: 13,
      }}
    >
      <strong style={{ fontFamily: 'var(--font-poppins), sans-serif', marginRight: 8 }}>Menu booklet</strong>
      <a href={link({ lang: 'en' })} style={pill(lang === 'en')}>English</a>
      <a href={link({ lang: 'es' })} style={pill(lang === 'es')}>Español</a>
      <span style={{ width: 12 }} />
      <a href={link({ prices: !prices })} style={pill(prices)}>{prices ? 'Prices on' : 'Prices off'}</a>
      <a href={link({ bleed: !bleed })} style={pill(bleed)} title="Adds 3 mm bleed on every edge, as print shops ask for">
        {bleed ? 'Print shop: 3 mm bleed' : 'Home print (A5)'}
      </a>
      <span style={{ color: brand.ink70, marginLeft: 8 }}>
        {pages} A5 pages{pages % 4 === 0 ? ' · folds into a booklet' : ''}
      </span>
      <button
        type="button"
        onClick={() => window.print()}
        style={{
          marginLeft: 'auto',
          padding: '8px 18px',
          borderRadius: 999,
          border: 0,
          background: brand.ink,
          color: brand.cream,
          fontWeight: 600,
          fontSize: 14,
          cursor: 'pointer',
        }}
      >
        Print / Save as PDF
      </button>
    </nav>
  );
}
