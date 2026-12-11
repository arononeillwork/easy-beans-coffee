/**
 * The café's open jobs, as the Business Agent publishes them: every job the
 * owner switches "On our website" on its Hiring page, while it's open. The
 * contract lives in the business-agent repo, docs/WEBSITE.md → "Jobs"
 * (`GET /api/site/<business>/jobs`, version 1, only ever grows).
 *
 * Shared by the server (the jobs pages, the posters) and the browser (the
 * application form), so nothing here is server-only.
 */
import type { Lang } from '@/i18n/config';

export type JobContract = 'permanent' | 'part_time' | 'part_or_full_time' | 'seasonal' | 'temporary' | 'internship';

export interface AgentJob {
  /** The agent's id: this site's page for it is /jobs/<id>, its poster /jobs/<id>/poster. */
  id: string;
  title: string;
  position: string | null;
  contract: JobContract;
  contract_label: string;
  hours_per_week: number | null;
  pay: string | null;
  description: string | null;
  opened_on: string;
  closes_on: string | null;
  /** One this site always shows and the agent doesn't list right now (src/features/jobs/standingJobs.ts). */
  standing?: boolean;
}

export interface AgentJobs {
  version: 1;
  business: { id: number; name: string };
  jobs: AgentJob[];
  apply: { cv_max_bytes: number; cv_accept: string };
  contact: { email: string | null; instagram: string | null; whatsapp: string | null; phone: string | null; address: string | null } | null;
}

const isText = (v: unknown): v is string => typeof v === 'string';
const textOrNull = (v: unknown) => (isText(v) && v.trim() ? v.trim() : null);
const CONTRACTS: JobContract[] = ['permanent', 'part_time', 'part_or_full_time', 'seasonal', 'temporary', 'internship'];
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isJobId = (v: string) => ID.test(v);

/** The agent's answer, checked; null when it isn't a version 1 jobs feed. A job that doesn't read is left out. */
export function parseAgentJobs(json: unknown): AgentJobs | null {
  const d = json as Partial<AgentJobs> | null;
  if (!d || d.version !== 1 || !Array.isArray(d.jobs)) return null;
  const jobs: AgentJob[] = [];
  for (const raw of d.jobs as unknown[]) {
    const j = raw as Partial<AgentJob> | null;
    if (!j || !isText(j.id) || !ID.test(j.id) || !isText(j.title) || !j.title.trim()) continue;
    jobs.push({
      id: j.id,
      title: j.title.trim(),
      position: textOrNull(j.position),
      contract: CONTRACTS.includes(j.contract as JobContract) ? (j.contract as JobContract) : 'part_time',
      contract_label: textOrNull(j.contract_label) ?? '',
      hours_per_week: typeof j.hours_per_week === 'number' && j.hours_per_week > 0 ? j.hours_per_week : null,
      pay: textOrNull(j.pay),
      description: textOrNull(j.description),
      opened_on: isText(j.opened_on) ? j.opened_on : '',
      closes_on: isText(j.closes_on) && /^\d{4}-\d{2}-\d{2}$/.test(j.closes_on) ? j.closes_on : null,
    });
  }
  const apply = d.apply as Partial<AgentJobs['apply']> | undefined;
  const c = d.contact as Partial<NonNullable<AgentJobs['contact']>> | undefined;
  return {
    version: 1,
    business: { id: Number(d.business?.id) || 1, name: textOrNull(d.business?.name) ?? 'Easy Beans Coffee' },
    jobs,
    apply: {
      cv_max_bytes: typeof apply?.cv_max_bytes === 'number' ? apply.cv_max_bytes : 10 * 1024 * 1024,
      cv_accept: textOrNull(apply?.cv_accept) ?? '.pdf,.doc,.docx,image/*',
    },
    contact: c
      ? { email: textOrNull(c.email), instagram: textOrNull(c.instagram), whatsapp: textOrNull(c.whatsapp), phone: textOrNull(c.phone), address: textOrNull(c.address) }
      : null,
  };
}

const CONTRACT_WORDS: Record<Lang, Record<JobContract, string>> = {
  en: { permanent: 'Permanent, full time', part_time: 'Part time', part_or_full_time: 'Part or full time', seasonal: 'Seasonal', temporary: 'Temporary', internship: 'Internship' },
  es: { permanent: 'Indefinido, jornada completa', part_time: 'Media jornada', part_or_full_time: 'Media jornada o completa', seasonal: 'Fijo discontinuo', temporary: 'Temporal', internship: 'Prácticas' },
};
export const contractWords = (c: JobContract, lang: Lang) => CONTRACT_WORDS[lang][c];

/** "Part time · 20 h a week · €9,50 an hour": the short line under a job's title. */
export function jobFacts(job: AgentJob, lang: Lang): string[] {
  return [
    contractWords(job.contract, lang),
    job.hours_per_week ? (lang === 'es' ? `${job.hours_per_week} h/semana` : `${job.hours_per_week} h a week`) : null,
    job.pay,
  ].filter((x): x is string => !!x);
}

/** The description as paragraphs (split by blank lines), each with its line breaks. */
export const paragraphs = (text: string | null) => (text ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** A line that only names a language ("Español", "English", "— In English —", "[EN]", "🇬🇧 English:"), or null. */
function languageLine(line: string): Lang | null {
  const name = line.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').toLowerCase();
  if (/^(?:(?:en|in)\s+)?(?:español|espanol|castellano|spanish|es)$/.test(name)) return 'es';
  if (/^(?:(?:en|in)\s+)?(?:english|inglés|ingles|en)$/.test(name)) return 'en';
  return null;
}

/**
 * The description in the visitor's language. The agent keeps one description per
 * job, so a job written in both languages has a line naming each ("Español", then
 * "English"): the Spanish site shows what follows "Español", the English site what
 * follows "English", as the language toggle switches. Text before the first such
 * line is in the language not named when only one is named, and shared when both
 * are. With no such line, the whole description shows in both. A language it
 * isn't written in gets the other one rather than nothing.
 */
export function descriptionIn(text: string | null, lang: Lang): string | null {
  if (!text?.trim()) return null;
  const parts: { lang: Lang | null; lines: string[] }[] = [{ lang: null, lines: [] }];
  for (const line of text.split('\n')) {
    const named = languageLine(line);
    if (named) parts.push({ lang: named, lines: [] });
    else parts[parts.length - 1].lines.push(line);
  }
  if (parts.length === 1) return text.trim();
  const body = (p: { lines: string[] }) => p.lines.join('\n').trim();
  const lead = body(parts[0]);
  const named = new Set(parts.slice(1).map((p) => p.lang));
  const mine = parts.slice(1).filter((p) => p.lang === lang).map(body).filter(Boolean).join('\n\n');
  if (mine) return [named.size > 1 ? lead : '', mine].filter(Boolean).join('\n\n');
  if (lead && !named.has(lang)) return lead;
  return parts.slice(1).map(body).filter(Boolean).join('\n\n') || lead || null;
}

/** "15 Jan 2027" / "15 ene 2027". */
export function jobDate(day: string, lang: Lang) {
  const d = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Someone's Instagram username from whatever they type or paste: "@ItsElmus",
 * "itselmus", "instagram.com/itselmus" or the link the app shares
 * ("https://www.instagram.com/itselmus/?igsh=…"). Lower case, no @, as the
 * agent keeps it on Hiring; null when it isn't one (or is a TikTok).
 */
export function instagramHandle(raw: string | null | undefined): string | null {
  const v = (raw ?? '').trim();
  if (/tiktok\.com/i.test(v)) return null;
  const handle = v.replace(/^(https?:\/\/)?(www\.|m\.)?instagram\.com\/@?/i, '').replace(/[/?#].*$/, '').replace(/^@/, '').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
}

/** Their Instagram profile, to check it's them. */
export const instagramProfile = (handle: string) => `https://www.instagram.com/${handle}/`;

/**
 * The languages offered on the apply form, the most common first: each sent by its English name (as the
 * Business Agent keeps it, and shows in its own language on Hiring), shown here in the visitor's. Any other
 * is typed and sent as typed. business-agent repo, docs/WEBSITE.md → "Jobs" (`languages`).
 */
export const COMMON_LANGUAGES: { value: string; label: Record<Lang, string> }[] = [
  { value: 'Spanish', label: { es: 'Español', en: 'Spanish' } },
  { value: 'English', label: { es: 'Inglés', en: 'English' } },
  { value: 'French', label: { es: 'Francés', en: 'French' } },
  { value: 'German', label: { es: 'Alemán', en: 'German' } },
  { value: 'Italian', label: { es: 'Italiano', en: 'Italian' } },
  { value: 'Portuguese', label: { es: 'Portugués', en: 'Portuguese' } },
  { value: 'Dutch', label: { es: 'Neerlandés', en: 'Dutch' } },
  { value: 'Russian', label: { es: 'Ruso', en: 'Russian' } },
  { value: 'Arabic', label: { es: 'Árabe', en: 'Arabic' } },
  { value: 'Chinese', label: { es: 'Chino', en: 'Chinese' } },
];

/** Up to 12 languages, each up to 40 characters, as the agent takes them. */
export const MAX_LANGUAGES = 12;

/**
 * The languages picked and typed: trimmed, each once whatever its capitals, up to 12 of up to 40
 * characters. One of the common ones typed in either language ("inglés") is sent by its English name.
 */
export function cleanLanguages(languages: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const raw of languages) {
    const typed = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
    const common = COMMON_LANGUAGES.find((l) => [l.value, l.label.es, l.label.en].some((n) => plain(n) === plain(typed)));
    const name = common?.value ?? typed;
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out.slice(0, MAX_LANGUAGES);
}

/** A language as this page shows it: a common one in the visitor's language, any other as typed. */
export const languageLabel = (name: string, lang: Lang) => COMMON_LANGUAGES.find((l) => l.value === name)?.label[lang] ?? name;

/** How well they speak it, best first. Sent in English, like the language names. */
export const LANGUAGE_LEVELS = [
  { value: 'Native', label: { en: 'Native', es: 'Nativo' } },
  { value: 'Fluent', label: { en: 'Fluent', es: 'Fluido' } },
  { value: 'Conversational', label: { en: 'Conversational', es: 'Conversación' } },
  { value: 'Basic', label: { en: 'Basic', es: 'Básico' } },
] as const satisfies readonly { value: string; label: Record<Lang, string> }[];

export type LanguageLevel = (typeof LANGUAGE_LEVELS)[number]['value'];

/**
 * A language as sent to the agent, its level after it: "Spanish (Fluent)". The agent keeps each as a
 * line of text (up to 40 characters), so the level travels inside it and Hiring shows it as written.
 */
export const withLevel = (name: string, level: LanguageLevel | null) => (level ? `${name} (${level})` : name);

/** The CV a visitor may attach here: the site's own limit (a request to the site can't be much bigger), within the agent's. */
export const SITE_CV_MAX_BYTES = 4 * 1024 * 1024;

/**
 * Every way to apply that doesn't need the form, from the café's details: an
 * email with their CV, an Instagram message, a WhatsApp message, or a CV handed
 * in at the counter. Each link already says which job it's about.
 */
export interface ApplyRoutes {
  email: { address: string; href: string } | null;
  instagram: { handle: string; href: string } | null;
  whatsapp: { number: string; href: string } | null;
  inPerson: { address: string; mapsUrl: string | null } | null;
}

export function applyRoutes(
  contact: { email: string | null; instagram: string | null; whatsapp: string | null; address: string | null; mapsUrl?: string | null },
  job: Pick<AgentJob, 'title'> | null,
  lang: Lang,
): ApplyRoutes {
  const about = job
    ? lang === 'es' ? `Solicitud: ${job.title}` : `Application: ${job.title}`
    : lang === 'es' ? 'Quiero trabajar en Easy Beans' : 'I’d like to work at Easy Beans';
  const hello = job
    ? lang === 'es' ? `¡Hola! Me gustaría solicitar el puesto de ${job.title}.` : `Hi! I’d like to apply for the ${job.title} job.`
    : lang === 'es' ? '¡Hola! Me gustaría trabajar con vosotros.' : 'Hi! I’d love to work with you.';
  const body = lang === 'es'
    ? `${hello}\n\nMi nombre:\nMi teléfono:\nCuándo puedo trabajar:\n\nAdjunto mi CV.`
    : `${hello}\n\nMy name:\nMy phone:\nWhen I can work:\n\nMy CV is attached.`;
  const handle = contact.instagram?.replace(/^@/, '') ?? null;
  const digits = contact.whatsapp?.replace(/\D/g, '') ?? '';
  return {
    email: contact.email ? { address: contact.email, href: `mailto:${contact.email}?subject=${encodeURIComponent(about)}&body=${encodeURIComponent(body)}` } : null,
    // ig.me opens a message to the account in the Instagram app (or instagram.com on a computer).
    instagram: handle ? { handle, href: `https://ig.me/m/${handle}` } : null,
    whatsapp: digits.length >= 8 ? { number: contact.whatsapp!, href: `https://wa.me/${digits}?text=${encodeURIComponent(hello)}` } : null,
    inPerson: contact.address ? { address: contact.address, mapsUrl: contact.mapsUrl ?? null } : null,
  };
}
