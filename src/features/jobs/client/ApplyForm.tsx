'use client';

import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import InstagramIcon from '@mui/icons-material/Instagram';
import type { Lang } from '@/i18n/config';
import { COMMON_LANGUAGES, SITE_CV_MAX_BYTES, cleanLanguages, instagramHandle, instagramProfile, languageLabel } from '../agentJobs';
import type { JobsCopy } from '../copy';
import { brand, radius } from '@/theme/brand';

type Problem = keyof JobsCopy['form']['errors'];
const FIELD_ERRORS = new Set<Problem>(['full_name', 'email', 'instagram', 'contact', 'phone', 'languages', 'consent', 'cv']);

/**
 * Applying on the site: for one job, or (with several, or none) the visitor
 * picks one or "no job in particular" for the CV pool. Posts to
 * /api/jobs/apply, which sends it to the Business Agent's Hiring board.
 *
 * Their CV comes first, as what the café most wants; then their Instagram,
 * which is enough on its own (typed or pasted, with a link to check it's
 * them). Without it, a name and an email. Then the languages they speak: the
 * common ones to tap, any other typed. Everything else is optional, folded
 * away under "Tell us more" so the form stays short.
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
  const [instagram, setInstagram] = useState('');
  const [more, setMore] = useState(false);
  const [languages, setLanguages] = useState<string[]>([]);
  const [otherLanguage, setOtherLanguage] = useState('');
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
    // The languages tapped, and one typed but not added yet.
    form.delete('languages');
    form.delete('language_other');
    for (const l of cleanLanguages([...languages, otherLanguage])) form.append('languages', l);
    try {
      const res = await fetch('/api/jobs/apply', { method: 'POST', body: form });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; again?: boolean; error?: string };
      if (res.ok && json.ok) {
        setDone({ again: !!json.again });
        return;
      }
      const p = (json.error && json.error in copy.errors ? json.error : 'generic') as Problem;
      if (p === 'phone') setMore(true);
      setProblem(p);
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
  const handle = instagramHandle(instagram);
  const toggleLanguage = (value: string) =>
    setLanguages((ls) => (ls.includes(value) ? ls.filter((l) => l !== value) : cleanLanguages([...ls, value])));
  const addLanguage = () => {
    if (!otherLanguage.trim()) return;
    setLanguages((ls) => cleanLanguages([...ls, otherLanguage]));
    setOtherLanguage('');
  };
  const typedLanguages = languages.filter((l) => !COMMON_LANGUAGES.some((c) => c.value === l));

  return (
    <Box component="form" onSubmit={submit} noValidate data-testid="apply-form">
      <Stack spacing={2}>
        {!jobId && jobs.length > 0 && (
          <TextField select label={copy.job} value={job} onChange={(e) => setJob(e.target.value)}>
            {jobs.map((j) => <MenuItem key={j.id} value={j.id}>{j.title}</MenuItem>)}
            <MenuItem value="">{copy.jobGeneral}</MenuItem>
          </TextField>
        )}
        {/* Their CV first: what the café most wants. */}
        <Box data-testid="apply-cv-box" sx={{ border: `1.5px dashed ${file ? brand.matchaGreen : brand.ink12}`, borderRadius: `${radius.md}px`, p: 2 }}>
          <input ref={fileInput} type="file" name="cv" accept={accept} hidden data-testid="apply-cv"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
            <Button variant={file ? 'outlined' : 'contained'} startIcon={<AttachFileRoundedIcon />} onClick={() => fileInput.current?.click()}>{copy.cvChoose}</Button>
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

        <TextField name="instagram" label={copy.instagram} placeholder={copy.instagramPlaceholder} value={instagram}
          onChange={(e) => setInstagram(e.target.value)} error={!!err('instagram')}
          helperText={err('instagram') ?? (handle ? (
            <Link href={instagramProfile(handle)} target="_blank" rel="noopener" data-testid="apply-instagram-check" sx={{ color: brand.rosePinkDeep }}>
              {copy.instagramCheck} instagram.com/{handle} ↗
            </Link>
          ) : copy.instagramHint)}
          slotProps={{
            htmlInput: { maxLength: 200, autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false },
            input: { startAdornment: <InputAdornment position="start"><InstagramIcon sx={{ color: brand.rosePinkDeep }} /></InputAdornment> },
          }} />

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField name="full_name" label={copy.name} autoComplete="name" error={!!err('full_name')} helperText={err('full_name')} sx={{ flex: 1 }} />
          <TextField name="email" type="email" label={copy.email} autoComplete="email" error={!!(err('email') ?? err('contact'))} helperText={err('email') ?? err('contact')} sx={{ flex: 1 }} />
        </Stack>

        <Box data-testid="apply-languages" role="group" aria-labelledby="apply-languages-label">
          <Typography id="apply-languages-label" variant="body2" sx={{ fontWeight: 600, mb: 1 }}>{copy.languages}</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {COMMON_LANGUAGES.map((l) => {
              const on = languages.includes(l.value);
              return (
                <Chip key={l.value} label={l.label[lang]} clickable onClick={() => toggleLanguage(l.value)} aria-pressed={on}
                  color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'} icon={on ? <CheckRoundedIcon /> : undefined} />
              );
            })}
            {typedLanguages.map((l) => (
              <Chip key={l} label={languageLabel(l, lang)} color="primary" onDelete={() => toggleLanguage(l)} />
            ))}
          </Box>
          <Stack direction="row" spacing={1} sx={{ mt: 1.5, alignItems: 'flex-start' }}>
            <TextField name="language_other" size="small" label={copy.languageOther} value={otherLanguage} sx={{ flex: 1, maxWidth: 320 }}
              onChange={(e) => setOtherLanguage(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLanguage(); } }}
              error={!!err('languages')} helperText={err('languages')} slotProps={{ htmlInput: { maxLength: 40 } }} />
            <Button variant="outlined" onClick={addLanguage} disabled={!otherLanguage.trim()} sx={{ minHeight: 40 }}>{copy.languageAdd}</Button>
          </Stack>
        </Box>

        {/* The rest is optional: folded away, still sent when filled in. */}
        <Button onClick={() => setMore((m) => !m)} aria-expanded={more} data-testid="apply-more" size="small"
          endIcon={<ExpandMoreRoundedIcon sx={{ transform: more ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />}
          sx={{ alignSelf: 'flex-start', color: brand.ink70 }}>
          {copy.more}
        </Button>
        <Collapse in={more} sx={{ mt: '0 !important' }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField name="availability" label={copy.availability} placeholder={copy.availabilityHint} sx={{ flex: 2 }} slotProps={{ htmlInput: { maxLength: 200 } }} />
              <TextField name="available_from" type="date" label={copy.from} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
            </Stack>
            <TextField name="phone" type="tel" label={copy.phone} autoComplete="tel" error={!!err('phone')} helperText={err('phone')} />
            {pool && <TextField name="roles" label={copy.roles} placeholder={copy.rolesHint} slotProps={{ htmlInput: { maxLength: 300 } }} />}
            <TextField name="message" label={copy.message} multiline minRows={3} slotProps={{ htmlInput: { maxLength: 1500 } }} />
          </Stack>
        </Collapse>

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
