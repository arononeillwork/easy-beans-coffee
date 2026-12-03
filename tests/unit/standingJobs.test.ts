import test from 'node:test';
import assert from 'node:assert/strict';
import { descriptionIn, jobFacts, parseAgentJobs, type AgentJobs } from '@/features/jobs/agentJobs';
import { STANDING_JOBS, agentJobFields, withStandingJobs } from '@/features/jobs/standingJobs';

/**
 * The barista job the site always shows. What must hold: /jobs is never empty
 * (no feed, or a feed without it), it's never there twice (the agent listing
 * it, by id or by title, wins), and an application for it while the agent
 * doesn't list it goes to the agent's CV pool wanting it, not refused as closed.
 *
 * Run with `npm run test:unit`.
 */

const BARISTA = STANDING_JOBS[0];
const feed = (jobs: unknown[]): AgentJobs => parseAgentJobs({
  version: 1, business: { id: 1, name: 'Easy Beans Coffee' }, jobs,
  apply: { cv_max_bytes: 10485760, cv_accept: '.pdf' }, contact: { email: 'hola@example.com' },
})!;

test('with no jobs feed, the barista job shows on its own: part time, no pay, in both languages', () => {
  const shown = withStandingJobs(null);
  assert.equal(shown.jobs.length, 1);
  const job = shown.jobs[0];
  assert.equal(job.id, 'b513967d-92ee-49cb-a164-a0343f6832c4');
  assert.equal(job.title, 'Barista');
  assert.equal(job.standing, true);
  assert.deepEqual(jobFacts(job, 'en'), ['Part time']);
  assert.deepEqual(jobFacts(job, 'es'), ['Media jornada']);
  assert.match(descriptionIn(job.description, 'en')!, /^If “coffee is coffee” makes you wince/);
  assert.doesNotMatch(descriptionIn(job.description, 'en')!, /Español|Buscamos/);
  assert.match(descriptionIn(job.description, 'es')!, /^Si te chirría oír/);
  assert.doesNotMatch(descriptionIn(job.description, 'es')!, /English|looking for/);
});

test('a feed without it gets it after its own jobs', () => {
  const shown = withStandingJobs(feed([{ id: '11111111-2222-4333-8444-555555555555', title: 'Kitchen help', contract: 'seasonal', opened_on: '2026-12-01' }]));
  assert.deepEqual(shown.jobs.map((j) => j.title), ['Kitchen help', 'Barista']);
  assert.equal(shown.contact?.email, 'hola@example.com');
  assert.equal(shown.apply.cv_accept, '.pdf');
});

test('once the agent lists it, the agent’s version shows, once', () => {
  const agents = withStandingJobs(feed([{ id: BARISTA.id, title: 'Barista', contract: 'part_or_full_time', hours_per_week: 25, opened_on: '2026-11-20' }]));
  assert.equal(agents.jobs.length, 1);
  assert.equal(agents.jobs[0].contract, 'part_or_full_time');
  assert.equal(agents.jobs[0].standing, undefined);
  // Another barista job made there, under its own id: still just the one.
  const another = withStandingJobs(feed([{ id: '99999999-2222-4333-8444-555555555555', title: ' barista ', contract: 'part_time', opened_on: '2026-12-01' }]));
  assert.deepEqual(another.jobs.map((j) => j.id), ['99999999-2222-4333-8444-555555555555']);
});

test('an application for it goes to the CV pool wanting it while the agent doesn’t list it', () => {
  assert.deepEqual(agentJobFields({ id: BARISTA.id, title: 'Barista', standing: true }, []), { job_id: null, roles: ['Barista'] });
  assert.deepEqual(agentJobFields({ id: BARISTA.id, title: 'Barista', standing: true }, ['barista', 'Kitchen']), { job_id: null, roles: ['Barista', 'Kitchen'] });
  // One the agent lists goes to its job; none, to the pool with what they ticked.
  assert.deepEqual(agentJobFields({ id: BARISTA.id, title: 'Barista' }, []), { job_id: BARISTA.id, roles: [] });
  assert.deepEqual(agentJobFields(null, ['Kitchen']), { job_id: null, roles: ['Kitchen'] });
});
