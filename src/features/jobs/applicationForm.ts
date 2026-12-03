import { cleanLanguages, instagramHandle } from './agentJobs';

/**
 * What the apply form sent (/api/jobs/apply), checked: everything but the CV
 * and the job, which the route checks against the file and the agent's list.
 *
 * Their Instagram is enough to apply on its own: they're their @ on the
 * agent's Hiring board until someone types their name. Otherwise a name and
 * an email. Nothing here reaches a server or a mailer, so it's tested alone
 * (tests/unit/jobsApply.test.ts).
 */

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface ApplicationFields {
  /** Their name, or their @ when they only gave their Instagram. */
  full_name: string;
  /** Their email or their Instagram (or both): either is enough to reach them. */
  email: string | null;
  phone: string | null;
  /** Their username: lower case, no @. */
  instagram: string | null;
  availability: string | null;
  available_from: string | null;
  roles: string[];
  /** The languages they speak: the common ones by their English name, others as typed. */
  languages: string[];
  message: string | null;
  lang: 'es' | 'en';
}

/** A field the form shows under itself: what's wrong, said back to the visitor. */
export type FormProblem = 'full_name' | 'email' | 'instagram' | 'contact' | 'phone' | 'consent';

const text = (form: FormData, name: string, max: number) => {
  const v = form.get(name);
  return typeof v === 'string' ? v.trim().replace(/\r\n/g, '\n').slice(0, max) : '';
};

export function readApplicationForm(form: FormData): { fields: ApplicationFields } | { problem: FormProblem } {
  const name = text(form, 'full_name', 120).replace(/\s+/g, ' ');
  const email = text(form, 'email', 254).toLowerCase();
  const phone = text(form, 'phone', 30);
  const typedInstagram = text(form, 'instagram', 200);
  const instagram = typedInstagram ? instagramHandle(typedInstagram) : null;
  if (typedInstagram && !instagram) return { problem: 'instagram' };
  if (!name && !instagram) return { problem: 'full_name' };
  if (email && !EMAIL.test(email)) return { problem: 'email' };
  if (!email && !instagram) return { problem: 'contact' };
  if (phone && !PHONE.test(phone)) return { problem: 'phone' };
  if (form.get('consent') !== 'yes') return { problem: 'consent' };
  const from = text(form, 'available_from', 10);
  return {
    fields: {
      full_name: name || `@${instagram}`,
      email: email || null,
      phone: phone || null,
      instagram,
      availability: text(form, 'availability', 200) || null,
      available_from: DAY.test(from) ? from : null,
      roles: text(form, 'roles', 300).split(',').map((r) => r.trim().slice(0, 60)).filter(Boolean).slice(0, 10),
      languages: cleanLanguages(form.getAll('languages').filter((v): v is string => typeof v === 'string').slice(0, 30)),
      message: text(form, 'message', 1500) || null,
      lang: text(form, 'lang', 2) === 'en' ? 'en' : 'es',
    },
  };
}

/** The visitor's own mistakes the agent names: said back to them, never emailed on. */
const THEIRS = new Set(['full_name', 'email', 'instagram', 'contact', 'phone', 'cv', 'consent', 'job_closed', 'available_from', 'availability', 'message', 'roles', 'languages']);

/**
 * Whether the agent's refusal is the visitor's to fix. An agent from before
 * Instagram alone was enough asks for an email they never had to give: that one
 * isn't theirs, so the application is emailed to the café instead.
 */
export function theirsToFix(problem: string | undefined, gaveEmail: boolean): problem is string {
  if (!problem || !THEIRS.has(problem)) return false;
  return gaveEmail || (problem !== 'email' && problem !== 'contact');
}
