'use client';

import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Collapse from '@mui/material/Collapse';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import InstagramIcon from '@mui/icons-material/Instagram';
import type { Lang } from '@/i18n/config';
import { COMMON_LANGUAGES, LANGUAGE_LEVELS, MAX_LANGUAGES, SITE_CV_MAX_BYTES, cleanLanguages, instagramHandle, instagramProfile, languageLabel, withLevel, type LanguageLevel } from '../agentJobs';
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
 * them). Without it, a name and an email. Then the languages they speak, one
 * by one from a list (or typed), each with how well they speak it. Everything else is optional, folded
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
  const [languages, setLanguages] = useState<{ name: string; level: LanguageLevel | null }[]>([]);
  const [languageInput, setLanguageInput] = useState('');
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
    // The languages added, each with its level, and one typed but not added yet.
    form.delete('languages');
    form.delete('language_new');
    const pending = cleanLanguages([languageInput]).filter((n) => !languages.some((l) => l.name === n));
    for (const l of [...languages, ...pending.map((name) => ({ name, level: null }))]) form.append('languages', withLevel(l.name, l.level));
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
  const addLanguage = (typed: string) => {
    const [name] = cleanLanguages([typed]);
    if (name) setLanguages((ls) => (ls.some((l) => l.name === name) || ls.length >= MAX_LANGUAGES ? ls : [...ls, { name, level: null }]));
    setLanguageInput('');
  };
  const setLevel = (name: string, level: LanguageLevel | null) =>
    setLanguages((ls) => ls.map((l) => (l.name === name ? { ...l, level } : l)));
  const removeLanguage = (name: string) => setLanguages((ls) => ls.filter((l) => l.name !== name));
  const languageOptions = COMMON_LANGUAGES.filter((c) => !languages.some((l) => l.name === c.value));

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
          {languages.length > 0 && (
            <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0, m: 0, mb: 1.5 }}>
              {languages.map((l) => {
                const shown = languageLabel(l.name, lang);
                return (
                  <Box component="li" key={l.name} data-testid="apply-language"
                    sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 2, pr: 0.5, py: 0.75, borderRadius: `${radius.md}px`, border: `1px solid ${brand.ink12}`, backgroundColor: brand.white }}>
                    <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 600, overflowWrap: 'anywhere', lineHeight: 1.3 }}>{shown}</Typography>
                    <TextField select size="small" label={copy.languageLevel} value={l.level ?? ''}
                      onChange={(e) => setLevel(l.name, (e.target.value || null) as LanguageLevel | null)}
                      slotProps={{ select: { inputProps: { 'aria-label': `${copy.languageLevel}: ${shown}` } } }}
                      sx={{ width: { xs: 140, sm: 180 }, flexShrink: 0 }}>
                      {LANGUAGE_LEVELS.map((lv) => <MenuItem key={lv.value} value={lv.value}>{lv.label[lang]}</MenuItem>)}
                    </TextField>
                    <IconButton aria-label={`${copy.languageRemove} ${shown}`} onClick={() => removeLanguage(l.name)} size="small">
                      <CloseRoundedIcon fontSize="small" />
                    </IconButton>
                  </Box>
                );
              })}
            </Stack>
          )}
          {languages.length < MAX_LANGUAGES && (
            <Autocomplete
              freeSolo
              options={languageOptions}
              getOptionLabel={(o) => (typeof o === 'string' ? o : o.label[lang])}
              value={null}
              inputValue={languageInput}
              onInputChange={(_, v, reason) => { if (reason !== 'reset') setLanguageInput(v); }}
              onChange={(_, v) => { if (v) addLanguage(typeof v === 'string' ? v : v.value); }}
              blurOnSelect
              openOnFocus
              sx={{ maxWidth: 360 }}
              renderInput={(params) => (
                <TextField {...params} name="language_new" size="small" label={copy.languageAdd}
                  helperText={err('languages') ?? copy.languageAddHint} error={!!err('languages')}
                  slotProps={{ htmlInput: { ...params.inputProps, maxLength: 40 } }} />
              )}
            />
          )}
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
