'use client';

import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import type { Lang } from '@/i18n/config';
import { SITE_CV_MAX_BYTES } from '../agentJobs';
import type { JobsCopy } from '../copy';
import { brand, radius } from '@/theme/brand';

type Problem = keyof JobsCopy['form']['errors'];
const FIELD_ERRORS = new Set<Problem>(['full_name', 'email', 'phone', 'consent', 'cv']);

/**
 * Applying on the site: for one job, or (with several, or none) the visitor
 * picks one or "no job in particular" for the CV pool. Posts to
 * /api/jobs/apply, which sends it to the Business Agent's Hiring board.
 */
export function ApplyForm({ lang, copy, jobs, jobId, accept }: {
  lang: Lang;
  copy: JobsCopy['form'];
  /** The jobs to choose from; empty: the CV pool only. */
  jobs: { id: string; title: string }[];
  /** The job this page is about (no choice shown). */
  jobId?: string;
  accept: string;
}) {
  const [job, setJob] = useState(jobId ?? jobs[0]?.id ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState<null | { again: boolean }>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const pickFile = (f: File | null) => {
    setProblem(null);
    if (f && f.size > SITE_CV_MAX_BYTES) {
      setProblem('cv');
      return;
    }
    setFile(f);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    const form = new FormData(e.currentTarget);
    form.set('job_id', job);
    form.set('lang', lang);
    form.delete('cv');
    if (file) form.set('cv', file);
    try {
      const res = await fetch('/api/jobs/apply', { method: 'POST', body: form });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; again?: boolean; error?: string };
      if (res.ok && json.ok) {
        setDone({ again: !!json.again });
        return;
      }
      setProblem((json.error && json.error in copy.errors ? json.error : 'generic') as Problem);
    } catch {
      setProblem('unavailable');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Box role="status" data-testid="apply-done" sx={{ textAlign: 'center', py: 4 }}>
        <CheckCircleRoundedIcon sx={{ fontSize: 56, color: brand.matchaGreen, mb: 1 }} />
        <Typography variant="h3" sx={{ fontSize: '1.5rem', mb: 1 }}>{copy.sentTitle}</Typography>
        <Typography sx={{ color: brand.ink70 }}>{done.again ? copy.againBody : copy.sentBody}</Typography>
      </Box>
    );
  }

  const err = (f: Problem) => (problem === f ? copy.errors[f] : undefined);
  const pool = job === '';

  return (
    <Box component="form" onSubmit={submit} noValidate data-testid="apply-form">
      <Stack spacing={2}>
        {!jobId && jobs.length > 0 && (
          <TextField select label={copy.job} value={job} onChange={(e) => setJob(e.target.value)}>
            {jobs.map((j) => <MenuItem key={j.id} value={j.id}>{j.title}</MenuItem>)}
            <MenuItem value="">{copy.jobGeneral}</MenuItem>
          </TextField>
        )}
        <TextField name="full_name" label={copy.name} required autoComplete="name" error={!!err('full_name')} helperText={err('full_name')} />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField name="email" type="email" label={copy.email} required autoComplete="email" error={!!err('email')} helperText={err('email')} sx={{ flex: 1 }} />
          <TextField name="phone" type="tel" label={copy.phone} autoComplete="tel" error={!!err('phone')} helperText={err('phone')} sx={{ flex: 1 }} />
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField name="availability" label={copy.availability} helperText={copy.availabilityHint} sx={{ flex: 2 }} slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField name="available_from" type="date" label={copy.from} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
        {pool && <TextField name="roles" label={copy.roles} helperText={copy.rolesHint} slotProps={{ htmlInput: { maxLength: 300 } }} />}
        <TextField name="instagram" label={copy.instagram} placeholder="@" slotProps={{ htmlInput: { maxLength: 60 } }} />
        <TextField name="message" label={copy.message} multiline minRows={3} slotProps={{ htmlInput: { maxLength: 1500 } }} />

        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.75 }}>{copy.cv}</Typography>
          <input ref={fileInput} type="file" name="cv" accept={accept} hidden data-testid="apply-cv"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Button variant="outlined" startIcon={<AttachFileRoundedIcon />} onClick={() => fileInput.current?.click()}>{copy.cvChoose}</Button>
            {file ? (
              <>
                <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>{file.name}</Typography>
                <Button size="small" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ''; }}>{copy.cvRemove}</Button>
              </>
            ) : (
              <Typography variant="body2" sx={{ color: brand.ink45 }}>{copy.cvHint}</Typography>
            )}
          </Stack>
          {err('cv') && <Typography variant="body2" sx={{ color: 'error.main', mt: 0.5 }}>{err('cv')}</Typography>}
        </Box>

        {/* Never shown: a bot that fills it in is ignored. */}
        <Box aria-hidden sx={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </Box>

        <FormControlLabel
          sx={{ alignItems: 'flex-start', bgcolor: brand.roseWash, borderRadius: `${radius.md}px`, p: 1.5, m: 0 }}
          control={<Checkbox name="consent" value="yes" sx={{ mt: -0.75 }} />}
          label={<Typography variant="body2">{copy.consent}</Typography>}
        />
        {err('consent') && <Typography variant="body2" sx={{ color: 'error.main' }}>{err('consent')}</Typography>}

        {problem && !FIELD_ERRORS.has(problem) && <Alert severity="warning">{copy.errors[problem]}</Alert>}

        <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ alignSelf: { sm: 'flex-start' } }}>
          {busy ? copy.sending : copy.send}
        </Button>
      </Stack>
    </Box>
  );
}
