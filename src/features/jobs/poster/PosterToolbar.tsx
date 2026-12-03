'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { brand } from '@/theme/brand';

type Choice = { key: string; value: string; label: string };

/**
 * Above the poster on screen, never printed: the design, the languages and the
 * paper, each a link (so a chosen poster can be bookmarked or shared), and Print.
 */
export function PosterToolbar({ groups }: { groups: { name: string; choices: Choice[] }[] }) {
  const path = usePathname();
  const params = useSearchParams();
  const href = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(key, value);
    return `${path}?${next.toString()}`;
  };
  return (
    <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'center', padding: '16px', fontSize: 14 }}>
      {groups.map((g) => (
        <div key={g.name} role="group" aria-label={g.name} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ color: brand.ink70, fontWeight: 600 }}>{g.name}</span>
          {g.choices.map((c) => {
            const on = (params.get(c.key) ?? g.choices[0].value) === c.value;
            return (
              <Link key={c.value} href={href(c.key, c.value)} replace scroll={false} aria-current={on ? 'true' : undefined}
                style={{ padding: '6px 12px', borderRadius: 999, textDecoration: 'none', color: on ? brand.white : brand.ink,
                  background: on ? brand.ink : brand.white, border: `1px solid ${brand.ink12}` }}>
                {c.label}
              </Link>
            );
          })}
        </div>
      ))}
      <button type="button" onClick={() => window.print()} data-testid="poster-print"
        style={{ padding: '8px 18px', borderRadius: 999, border: 'none', background: brand.rosePink, color: brand.ink, fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>
        Print · Imprimir
      </button>
    </div>
  );
}
