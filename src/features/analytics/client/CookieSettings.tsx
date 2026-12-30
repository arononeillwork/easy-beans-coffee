'use client';

import Button from '@mui/material/Button';
import { useLanguage } from '@/i18n/LanguageProvider';
import { ASK_EVENT } from './analytics';

/** Asks about cookies again, to change the answer (the cookies page). */
export function CookieSettings() {
  const { t } = useLanguage();
  return (
    <Button variant="outlined" color="inherit" data-no-analytics onClick={() => window.dispatchEvent(new Event(ASK_EVENT))}>
      {t.cookies.change}
    </Button>
  );
}
