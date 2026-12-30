'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useLanguage } from '@/i18n/LanguageProvider';
import { localePath } from '@/i18n/config';
import { brand, radius, shadow } from '@/theme/brand';
import { clickLabel, contactKind, isPrivatePage, parseMeasurementId } from '../events';
import { ASK_EVENT, getConsent, pageView, setConsent, start, track } from './analytics';

/** Set while nobody has answered the cookie question, so the subscribe popup waits its turn. */
let asking = false;
export const isAsking = () => asking;

/**
 * Google Analytics on the public site: asks about cookies, then counts pages
 * and what's pressed. Whether there's one, and which, comes from the Business
 * Agent (`/api/analytics`); with none, nothing shows and nothing is counted.
 */
export function Analytics() {
  const { t, lang } = useLanguage();
  const copy = t.cookies;
  const pathname = usePathname();
  const [id, setId] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  // As they arrived: the link that brought them, however far they've gone when they answer.
  const landing = useRef<{ href: string; referrer: string } | null>(null);

  useEffect(() => {
    landing.current = { href: window.location.href, referrer: document.referrer };
    let cancelled = false;
    fetch('/api/analytics')
      .then((res) => (res.ok ? res.json() : null))
      .then((body: unknown) => {
        const found = parseMeasurementId(body);
        if (cancelled || !found) return;
        setId(found);
        if (getConsent() === null) setAsk(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    asking = ask;
  }, [ask]);

  useEffect(() => {
    const reopen = () => setAsk(true);
    window.addEventListener(ASK_EVENT, reopen);
    return () => window.removeEventListener(ASK_EVENT, reopen);
  }, []);

  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (!id || !(allowed || getConsent() === 'yes') || !landing.current) return;
    start(id, landing.current);
    pageView(window.location.href);
  }, [id, allowed, pathname]);

  // Everything pressed, by what it says. Not on someone's account or order, nor what they do inside a form.
  useEffect(() => {
    const pressed = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('a[href], button') : null;
      if (!target || target.closest('[data-no-analytics]') || isPrivatePage(window.location.pathname)) return;
      if (target.closest('form') && target.getAttribute('type') !== 'submit') return;
      const href = target instanceof HTMLAnchorElement ? target.href : null;
      const label = (href && contactKind(href)) || clickLabel(target.getAttribute('aria-label') ?? target.innerText);
      if (label) track('select_content', { content_type: href ? 'link' : 'button', content_id: label });
    };
    // Before the page's own handlers, which may leave for another one.
    document.addEventListener('click', pressed, true);
    return () => document.removeEventListener('click', pressed, true);
  }, []);

  const answer = (yes: boolean) => {
    setConsent(yes ? 'yes' : 'no');
    setAllowed(yes);
    setAsk(false);
  };

  if (!ask || !id) return null;
  return (
    <Box
      component="section"
      aria-label={copy.title}
      data-testid="cookie-banner"
      data-no-analytics
      sx={{
        position: 'fixed',
        zIndex: 1250,
        left: { xs: 12, sm: 'auto' },
        right: { xs: 12, sm: 24 },
        bottom: { xs: 12, sm: 24 },
        maxWidth: { sm: 420 },
        p: 2.5,
        backgroundColor: brand.white,
        color: brand.ink,
        borderRadius: `${radius.lg}px`,
        boxShadow: shadow.lift,
      }}
    >
      <Typography sx={{ fontSize: '0.9375rem', lineHeight: 1.5 }}>
        {copy.ask}{' '}
        <Box component={Link} href={localePath(lang, '/cookies')} sx={{ color: 'inherit', textUnderlineOffset: 3 }}>
          {copy.more}
        </Box>
      </Typography>
      {/* The same weight for both, as the law asks: no is as easy as yes. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25, mt: 2 }}>
        <Button variant="outlined" color="inherit" onClick={() => answer(false)}>
          {copy.no}
        </Button>
        <Button variant="outlined" color="inherit" onClick={() => answer(true)}>
          {copy.yes}
        </Button>
      </Box>
    </Box>
  );
}
