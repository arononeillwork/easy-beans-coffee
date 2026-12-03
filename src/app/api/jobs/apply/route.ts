import { NextResponse } from 'next/server';
import { SITE_CV_MAX_BYTES, isJobId } from '@/features/jobs/agentJobs';
import { getAgentJobs } from '@/server/businessAgent/jobsFeed';
import { sendApplication } from '@/server/businessAgent/jobs';

/**
 * An application from the jobs pages (multipart form, the CV as a file). Sent
 * on to the Business Agent's Hiring board, or emailed to the café when the
 * agent can't take it (src/server/businessAgent/jobs.ts). Nothing is kept here.
 *
 * Answers `{ ok, again }`, or `{ error }` with the field or reason the form
 * shows: full_name, email, phone, consent, cv, job_closed, rate_limited,
 * unavailable, invalid_request.
 */

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CV_TYPES = /^(application\/(pdf|msword|rtf|vnd\.openxmlformats-officedocument\.wordprocessingml\.document|vnd\.oasis\.opendocument\.text)|text\/plain|image\/(png|jpeg|webp|heic|heif))$/;
const CV_NAMES = /\.(pdf|docx?|odt|rtf|txt|pages|heic|heif|png|jpe?g|webp)$/i;

/** Per visitor, per server instance: enough for a family on one Wi-Fi, not a script. */
const WINDOW_MS = 10 * 60_000;
const MAX_IN_WINDOW = 5;
const recent = new Map<string, number[]>();
function overLimit(ip: string | null) {
  if (!ip) return false;
  const now = Date.now();
  const mine = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (mine.length >= MAX_IN_WINDOW) return true;
  mine.push(now);
  recent.set(ip, mine);
  if (recent.size > 5000) recent.clear();
  return false;
}

const field = (form: FormData, name: string, max: number) => {
  const v = form.get(name);
  return typeof v === 'string' ? v.trim().replace(/\r\n/g, '\n').slice(0, max) : '';
};
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || null;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('invalid_request');
  }
  // The hidden field people never see: a bot that fills it in is thanked and ignored.
  if (field(form, 'website', 200)) return NextResponse.json({ ok: true, again: false });
  if (overLimit(ip)) return fail('rate_limited', 429);

  const full_name = field(form, 'full_name', 120).replace(/\s+/g, ' ');
  const email = field(form, 'email', 254).toLowerCase();
  const phone = field(form, 'phone', 30);
  const lang = field(form, 'lang', 2) === 'en' ? 'en' : 'es';
  if (!full_name) return fail('full_name');
  if (!EMAIL.test(email)) return fail('email');
  if (phone && !PHONE.test(phone)) return fail('phone');
  if (form.get('consent') !== 'yes') return fail('consent');
  const from = field(form, 'available_from', 10);

  let cv: { file_name: string; mime_type: string; bytes: Buffer } | null = null;
  const file = form.get('cv');
  if (file && typeof file !== 'string' && file.size > 0) {
    const type = (file.type || '').toLowerCase();
    if (file.size > SITE_CV_MAX_BYTES || !(CV_TYPES.test(type) || (!type && CV_NAMES.test(file.name))) || file.name.length > 255) return fail('cv');
    cv = { file_name: file.name || 'cv', mime_type: type || 'application/octet-stream', bytes: Buffer.from(await file.arrayBuffer()) };
  }

  // The job, as the agent last listed it: one that's gone from the list is closed.
  const jobId = field(form, 'job_id', 40);
  let job: { id: string; title: string } | null = null;
  if (jobId) {
    if (!isJobId(jobId)) return fail('invalid_request');
    const listed = (await getAgentJobs())?.jobs.find((j) => j.id === jobId);
    if (!listed) return fail('job_closed', 409);
    job = { id: listed.id, title: listed.title };
  }

  const sent = await sendApplication({
    job,
    full_name,
    email,
    phone: phone || null,
    instagram: field(form, 'instagram', 60).replace(/^@/, '') || null,
    availability: field(form, 'availability', 200) || null,
    available_from: DAY.test(from) ? from : null,
    roles: field(form, 'roles', 300).split(',').map((r) => r.trim().slice(0, 60)).filter(Boolean).slice(0, 10),
    message: field(form, 'message', 1500) || null,
    cv,
    lang,
  });
  if (!sent.ok) return fail(sent.problem, sent.problem === 'unavailable' ? 503 : sent.problem === 'job_closed' ? 409 : 400);
  return NextResponse.json({ ok: true, again: sent.again });
}
