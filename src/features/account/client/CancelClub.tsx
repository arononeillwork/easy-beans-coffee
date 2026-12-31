'use client';

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useLanguage } from '@/i18n/LanguageProvider';
import { brand } from '@/theme/brand';
import type { AccountClub } from '../types';
import { accountApi } from './accountApi';

/**
 * Leaving the coffee club, just above deleting the account. Only for a member:
 * a button that asks once more, then Square stops charging them (through the
 * Business Agent, which marks them cancelled). Cancelled already: until when
 * it runs, with nothing left to press.
 */
export function CancelClub({ club, onCancelled }: { club: AccountClub | null; onCancelled: () => void }) {
  const { t, lang } = useLanguage();
  const labels = t.account;
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Cancelled just now: the last day, until the pass has been read again. */
  const [done, setDone] = useState<{ ends_on: string | null } | null>(null);

  const pass = club?.pass;
  if (!pass && !done) return null;
  const endsOn = pass?.ends_on ?? done?.ends_on ?? null;
  const cancelled = Boolean(done || endsOn);

  const cancel = async () => {
    setSending(true);
    setFailed(false);
    const result = await accountApi.cancelClub();
    setSending(false);
    setAsking(false);
    if (result.ok) {
      setDone({ ends_on: result.ends_on });
      onCancelled();
    } else if (result.error === 'not_a_member') {
      // Over since the page was read: the card says how things stand now.
      onCancelled();
    } else {
      setFailed(true);
    }
  };

  const day = (date: string) =>
    new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
      new Date(`${date}T12:00:00Z`),
    );

  return (
    <Box data-testid="club-cancel" sx={{ mt: 3, pt: 3, borderTop: `1px solid ${brand.ink06}` }}>
      <Typography variant="h6" component="h3" sx={{ mb: 0.5 }}>
        {labels.clubCancelHeadline}
      </Typography>
      {/* Always mounted, so a screen reader hears it change. */}
      <Typography role="status" sx={{ fontSize: '0.875rem', color: brand.ink70 }}>
        {!cancelled
          ? labels.clubCancelBody
          : endsOn
            ? labels.clubCancelledUntil.replace('{date}', day(endsOn))
            : labels.clubCancelled}
      </Typography>
      {!cancelled && (
        <Button variant="outlined" color="error" onClick={() => setAsking(true)} sx={{ mt: 2 }}>
          {labels.clubCancel}
        </Button>
      )}
      {failed && !cancelled && (
        <Typography role="alert" sx={{ color: brand.rosePinkDeep, fontSize: '0.875rem', mt: 1.5 }}>
          {labels.clubCancelFailed}
        </Typography>
      )}

      <Dialog
        open={asking}
        onClose={() => {
          if (!sending) setAsking(false);
        }}
        aria-labelledby="cancel-club-title"
      >
        <DialogTitle id="cancel-club-title">{labels.clubCancelAsk}</DialogTitle>
        <DialogContent>
          <DialogContentText>{labels.clubCancelBody}</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="text" onClick={() => setAsking(false)} disabled={sending}>
            {labels.clubCancelKeep}
          </Button>
          <Button variant="contained" color="error" onClick={cancel} disabled={sending}>
            {labels.clubCancelConfirm}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
