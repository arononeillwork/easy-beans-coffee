/**
 * The jobs this site always shows while it has a jobs page, whatever the
 * Business Agent's jobs feed lists: the café is always taking CVs for
 * baristas, so /jobs never reads "no openings". Whether there is a jobs page
 * at all is the agent's to say (jobsOnWebsite in server/businessAgent/jobsFeed). Each is the job as it is on the agent's Hiring page (same id, so
 * /jobs/<id> and its poster are the same links the agent makes).
 *
 * While the agent lists it on its feed, the agent's version is shown (its
 * description, hours, closing date as edited there). While it doesn't (the
 * job isn't switched "On our website" there, but another is), this copy is,
 * and an application for it reaches the agent's CV pool wanting that role,
 * since the agent would refuse it as a job it doesn't list (`agentJobFields`).
 *
 * To stop showing one, take it out of this list.
 */
import type { AgentJob, AgentJobs } from './agentJobs';

export const STANDING_JOBS: readonly AgentJob[] = [
  {
    id: 'b513967d-92ee-49cb-a164-a0343f6832c4',
    title: 'Barista',
    position: 'Barista',
    contract: 'part_time',
    contract_label: 'Part time',
    hours_per_week: null,
    pay: null,
    description: [
      'Español',
      '',
      'Si te chirría oír “el café es café”, tenemos que hablar. Buscamos barista para Easy Beans, nuestra cafetería de especialidad en San Pedro de Alcántara.',
      '',
      'Lo que harás:\n• Espressos y bebidas con leche, frías y calientes\n• Matcha, smoothies y bowls\n• Atender la barra y a nuestros clientes',
      '',
      'Buscamos a alguien que:\n• Tenga experiencia, o muchas ganas de aprender\n• Hable español e inglés\n• Pueda trabajar fines de semana',
      '',
      'English',
      '',
      'If “coffee is coffee” makes you wince, we should talk. We’re looking for a barista at Easy Beans, our specialty café in San Pedro de Alcántara.',
      '',
      'What you’ll do:\n• Espresso and milk drinks, hot and iced\n• Matcha, smoothies and bowls\n• Look after the bar and our regulars',
      '',
      'You’ll fit in if you:\n• Have experience, or really want to learn\n• Speak Spanish and English\n• Can work weekends',
    ].join('\n'),
    opened_on: '2026-11-20',
    closes_on: null,
    standing: true,
  },
];

const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The agent's jobs with the standing ones it doesn't list added after them
 * (one it lists by the same id or title is the agent's). Never null: with no
 * feed at all, the standing jobs on their own.
 */
export function withStandingJobs(feed: AgentJobs | null, standing: readonly AgentJob[] = STANDING_JOBS): AgentJobs {
  const listed = feed?.jobs ?? [];
  const missing = standing.filter((s) => !listed.some((j) => j.id === s.id || sameTitle(j.title, s.title)));
  if (feed && missing.length === 0) return feed;
  return {
    version: 1,
    business: feed?.business ?? { id: 1, name: 'Easy Beans Coffee' },
    jobs: [...listed, ...missing.map((j) => ({ ...j, standing: true }))],
    apply: feed?.apply ?? { cv_max_bytes: 10 * 1024 * 1024, cv_accept: '.pdf,.doc,.docx,image/*' },
    contact: feed?.contact ?? null,
  };
}

/**
 * What an application tells the agent about its job: the job's id when the
 * agent lists it; for a standing job it doesn't, no job (the CV pool) with the
 * job's title first among the roles they'd like, so it's on Hiring as wanting
 * that job rather than refused as closed.
 */
export function agentJobFields(job: Pick<AgentJob, 'id' | 'title' | 'standing'> | null, roles: readonly string[]) {
  if (!job?.standing) return { job_id: job?.id ?? null, roles: [...roles] };
  const rest = roles.filter((r) => !sameTitle(r, job.title));
  return { job_id: null, roles: [job.title, ...rest].slice(0, 10) };
}
