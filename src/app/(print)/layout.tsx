import type { Metadata, Viewport } from 'next';
import { fontVariables } from '@/theme/fonts';

/**
 * Bare root layout for things printed from the site (the jobs' window
 * posters, the menu booklet): no header, footer, cart or popups, and nothing
 * indexed.
 */
export const metadata: Metadata = {
  title: 'Easy Beans Coffee',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#F7ECE4' };

export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={fontVariables}>
      <head>
        <style>{'*,*::before,*::after{box-sizing:border-box}'}</style>
      </head>
      <body style={{ margin: 0, background: '#E7E5E1', fontFamily: 'var(--font-figtree), sans-serif', color: '#1A1A1A' }}>{children}</body>
    </html>
  );
}
