import 'server-only';
import { agentKey, agentSiteUrl } from './newsletter';
import { sendMail } from '../email/mailer';

/**
 * Applications from the jobs pages into the Business Agent: each one is on its
 * Hiring board straight away (on the job's lane at Applied, or in the CV pool),
 * from "Website", with the CV, and the owners get a notification there. The
 * contract lives in the business-agent repo, docs/WEBSITE.md → "Jobs"
 * (`POST /api/site/<business>/apply`, with the website key).
 *
 * An application must never be lost: when the agent can't take it (down, no
 * key, a refusal that isn't the visitor's fault) it's emailed to the café
 * instead, CV attached, so somebody still reads it.
 */

const TIMEOUT_MS = 10_000;

export interface Application {
  job: { id: string; title: string } | null;
  full_name: string;
  email: string;
  phone: string | null;
  instagram: string | null;
  availability: string | null;
  available_from: string | null;
  roles: string[];
  message: string | null;
  cv: { file_name: string; mime_type: string; bytes: Buffer } | null;
  lang: 'es' | 'en';
}

/** What happened: in the agent (again: they'd applied before), emailed to the café instead, or why not. */
export type Sent =
  | { ok: true; again: boolean; via: 'agent' | 'email' }
  | { ok: false; problem: string };

/** The visitor's own mistakes the agent names: said back to them, never emailed on. */
const THEIRS = new Set(['full_name', 'email', 'phone', 'cv', 'consent', 'job_closed', 'available_from', 'availability', 'message', 'roles']);

async function toAgent(a: Application): Promise<Sent | null> {
  const base = agentSiteUrl();
  const key = agentKey();
  if (!base || !key) return null;
  try {
    const response = await fetch(`${base}/apply`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        job_id: a.job?.id ?? null,
        full_name: a.full_name,
        email: a.email,
        phone: a.phone,
        instagram: a.instagram,
        availability: a.availability,
        available_from: a.available_from,
        roles: a.roles,
        message: a.message,
        cv: a.cv ? { file_name: a.cv.file_name, mime_type: a.cv.mime_type, content: `data:${a.cv.mime_type || 'application/octet-stream'};base64,${a.cv.bytes.toString('base64')}` } : null,
        consent: true,
        lang: a.lang,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) {
      const json = (await response.json().catch(() => ({}))) as { again?: boolean };
      return { ok: true, again: !!json.again, via: 'agent' };
    }
    const json = (await response.json().catch(() => ({}))) as { problem?: string };
    if (json.problem && THEIRS.has(json.problem)) return { ok: false, problem: json.problem };
    console.error('Business Agent application refused', { status: response.status });
    return null;
  } catch {
    console.error('Business Agent application: agent unreachable');
    return null;
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

async function toCafe(a: Application): Promise<Sent> {
  const to = process.env.JOBS_EMAIL_TO?.trim() || 'easybeanscafe@gmail.com';
  const lines = [
    `Job: ${a.job?.title ?? 'No job in particular (CV pool)'}`,
    `Name: ${a.full_name}`,
    `Email: ${a.email}`,
    a.phone ? `Phone: ${a.phone}` : null,
    a.instagram ? `Instagram: @${a.instagram.replace(/^@/, '')}` : null,
    a.availability ? `When they can work: ${a.availability}` : null,
    a.available_from ? `Can start from: ${a.available_from}` : null,
    a.roles.length ? `Would like: ${a.roles.join(', ')}` : null,
    `Applied in: ${a.lang === 'es' ? 'Spanish' : 'English'}`,
    a.message ? `\n${a.message}` : null,
    '\nThe Business Agent couldn’t take this one, so it came here. Add them on Hiring.',
  ].filter((x): x is string => x !== null);
  const sent = await sendMail({
    to,
    replyTo: a.email,
    subject: `Job application from the website: ${a.full_name}${a.job ? ` (${a.job.title})` : ''}`,
    text: lines.join('\n'),
    html: `<pre style="font-family:inherit;white-space:pre-wrap">${esc(lines.join('\n'))}</pre>`,
    attachments: a.cv ? [{ filename: a.cv.file_name, content: a.cv.bytes, contentType: a.cv.mime_type }] : undefined,
  });
  return sent ? { ok: true, again: false, via: 'email' } : { ok: false, problem: 'unavailable' };
}

/** Send one application on: to the agent, else to the café's inbox. Never throws. */
export async function sendApplication(a: Application): Promise<Sent> {
  const agent = await toAgent(a);
  if (agent) return agent;
  return toCafe(a);
}
