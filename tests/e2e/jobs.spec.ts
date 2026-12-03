import { expect, test, type Page } from '@playwright/test';
import { SitePage } from './builders/pages';
import { FIXTURE } from './mockFeedsFixture.mjs';

/**
 * Jobs: the openings come from the Business Agent's jobs feed (stood in by
 * tests/e2e/mockFeeds.mjs). Each job goes straight to the form (a CV first,
 * or just an Instagram), which sends to /api/jobs/apply (answered here, in the
 * browser), with the other ways to apply under it (Instagram, WhatsApp, email,
 * the counter); and each job has a window poster with a code to scan.
 */

const JOB = FIXTURE.jobs[0];
/** The café's own barista job, which the site always shows (src/features/jobs/standingJobs.ts). */
const BARISTA_ID = 'b513967d-92ee-49cb-a164-a0343f6832c4';

async function open(page: Page, path: string) {
  await new SitePage(page).withPopupDismissed();
  await page.goto(path);
}

test('the jobs page lists the agent’s openings and links to each', async ({ page }) => {
  await open(page, '/en/jobs');
  const job = page.getByTestId('jobs-list').getByRole('listitem').filter({ hasText: JOB.title });
  await expect(job).toContainText('Part time · 20 h a week · €9,50 an hour');
  await job.getByRole('link', { name: 'See the job' }).click();
  await expect(page).toHaveURL(new RegExp(`/en/jobs/${JOB.id}$`));
  await expect(page.getByTestId('job-title')).toHaveText(JOB.title);
});

test('the café’s barista job always shows, part time, even when the agent doesn’t list it', async ({ page }) => {
  let sent: string | null = null;
  await page.route('**/api/jobs/apply', async (route) => {
    sent = route.request().postData();
    await route.fulfill({ status: 200, json: { ok: true, again: false } });
  });
  await open(page, '/en/jobs');
  const barista = page.getByTestId('jobs-list').getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Barista', exact: true }) });
  await expect(barista).toContainText('Part time');
  await barista.getByRole('link', { name: 'See the job' }).click();
  await expect(page).toHaveURL(new RegExp(`/en/jobs/${BARISTA_ID}$`));
  await expect(page.getByTestId('job-title')).toHaveText('Barista');
  await expect(page.getByTestId('job-description')).toContainText('If “coffee is coffee” makes you wince');
  await page.getByRole('navigation', { name: 'Language' }).first().getByRole('link', { name: 'Español' }).click();
  await expect(page).toHaveURL(new RegExp(`/es/jobs/${BARISTA_ID}$`));
  await expect(page.getByTestId('job-description')).toContainText('Si te chirría oír');

  const form = page.getByTestId('apply-form');
  await form.getByLabel('Tu Instagram').fill('@itselmus');
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Enviar mi solicitud' }).click();
  await expect(page.getByTestId('apply-done')).toBeVisible();
  expect(sent).toContain(BARISTA_ID);
});

test('the site takes an application for the barista job the agent doesn’t list', async ({ request }) => {
  // Not refused as a closed job: with no agent or email here, it can only say it couldn't send it.
  const res = await request.post('/api/jobs/apply', {
    multipart: { job_id: BARISTA_ID, instagram: '@itselmus', consent: 'yes', lang: 'en' },
  });
  expect(await res.json()).toEqual({ error: 'unavailable' });
});

test('a job written in both languages shows the half the language toggle picks', async ({ page }) => {
  await open(page, `/es/jobs/${JOB.id}`);
  await expect(page.getByTestId('job-description')).toContainText('Fines de semana y algunas mañanas.');
  await expect(page.getByTestId('job-description')).not.toContainText('Weekends');
  await page.getByRole('navigation', { name: 'Language' }).first().getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(new RegExp(`/en/jobs/${JOB.id}$`));
  await expect(page.getByTestId('job-description')).toContainText('Weekends and some weekday mornings.');
  await expect(page.getByTestId('job-description')).not.toContainText('Fines de semana');
  await expect(page.getByTestId('job-description')).not.toContainText('English');
});

test('a job goes straight to applying, and offers every other way, each saying which job', async ({ page }) => {
  await open(page, `/es/jobs/${JOB.id}`);
  await expect(page.getByTestId('job-apply-now')).toHaveAttribute('href', '#apply');
  await expect(page.getByTestId('job-apply-now')).toHaveText('Solicitar ahora');
  await expect(page.getByTestId('apply-route-email')).toHaveAttribute('href', new RegExp(`^mailto:${FIXTURE.agent.email}\\?subject=Solicitud%3A%20E2E%20Barista`));
  await expect(page.getByTestId('apply-route-instagram')).toHaveAttribute('href', /^https:\/\/ig\.me\/m\/[a-z0-9._]+$/);
  await expect(page.getByTestId('apply-route-whatsapp')).toHaveAttribute('href', /^https:\/\/wa\.me\/34611000999\?text=/);
  await expect(page.getByTestId('apply-route-in-person')).toHaveAttribute('title', FIXTURE.agent.address);
  const order = await page.locator('[data-testid^="apply-route-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['apply-route-instagram', 'apply-route-whatsapp', 'apply-route-email', 'apply-route-in-person']);
});

test('the form sends an application for the job, and says thank you', async ({ page }) => {
  let sent: string | null = null;
  await page.route('**/api/jobs/apply', async (route) => {
    sent = route.request().postData();
    await route.fulfill({ status: 200, json: { ok: true, again: false } });
  });
  await open(page, `/en/jobs/${JOB.id}`);
  const form = page.getByTestId('apply-form');
  await form.getByLabel('Your name').fill('Ana García');
  await form.getByLabel('Email').fill('ana@example.com');
  // The optional fields are folded away until asked for.
  await expect(form.getByLabel('When can you work?')).toBeHidden();
  await form.getByTestId('apply-more').click();
  await form.getByLabel('When can you work?').fill('Weekends');
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Send my application' }).click();
  await expect(page.getByTestId('apply-done')).toContainText('Thank you');
  expect(sent).toContain(JOB.id);
  expect(sent).toContain('Ana García');
  expect(sent).toContain('Weekends');
});

test('the form asks for a CV first, then an Instagram, and that alone is enough to apply', async ({ page }) => {
  let sent: string | null = null;
  await page.route('**/api/jobs/apply', async (route) => {
    sent = route.request().postData();
    await route.fulfill({ status: 200, json: { ok: true, again: false } });
  });
  await open(page, `/en/jobs/${JOB.id}`);
  const form = page.getByTestId('apply-form');
  const top = async (l: ReturnType<typeof form.getByLabel>) => (await l.boundingBox())!.y;
  const cv = await top(form.getByTestId('apply-cv-box'));
  const instagram = await top(form.getByLabel('Your Instagram'));
  const name = await top(form.getByLabel('Your name'));
  expect(cv).toBeLessThan(instagram);
  expect(instagram).toBeLessThan(name);

  await form.getByLabel('Your Instagram').fill('https://www.instagram.com/ItsElmus/?igsh=abc');
  await expect(form.getByTestId('apply-instagram-check')).toHaveAttribute('href', 'https://www.instagram.com/itselmus/');
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Send my application' }).click();
  await expect(page.getByTestId('apply-done')).toContainText('Thank you');
  expect(sent).toContain('instagram.com/ItsElmus');
});

test('they tap the languages they speak, and add any other', async ({ page }) => {
  let sent: string | null = null;
  await page.route('**/api/jobs/apply', async (route) => {
    sent = route.request().postData();
    await route.fulfill({ status: 200, json: { ok: true, again: false } });
  });
  await open(page, `/es/jobs/${JOB.id}`);
  const form = page.getByTestId('apply-form');
  await form.getByLabel('Tu Instagram').fill('@itselmus');
  const languages = form.getByTestId('apply-languages');
  await languages.getByRole('button', { name: 'Español' }).click();
  await languages.getByRole('button', { name: 'Inglés' }).click();
  await expect(languages.getByRole('button', { name: 'Inglés' })).toHaveAttribute('aria-pressed', 'true');
  await languages.getByLabel('Otro idioma').fill('Catalán');
  await languages.getByRole('button', { name: 'Añadir' }).click();
  await expect(languages).toContainText('Catalán');
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Enviar mi solicitud' }).click();
  await expect(page.getByTestId('apply-done')).toBeVisible();
  for (const l of ['Spanish', 'English', 'Catalán']) expect(sent).toContain(l);
});

test('without an Instagram or an email, the form says to add one', async ({ page }) => {
  await page.route('**/api/jobs/apply', (route) => route.fulfill({ status: 400, json: { error: 'contact' } }));
  await open(page, `/en/jobs/${JOB.id}`);
  const form = page.getByTestId('apply-form');
  await form.getByLabel('Your name').fill('Ana García');
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Send my application' }).click();
  await expect(form).toContainText('Add your Instagram or your email');
});

test('a closed job says so, and points to the others', async ({ page }) => {
  await open(page, '/en/jobs/00000000-0000-4000-8000-000000000000');
  await expect(page.getByTestId('job-gone')).toBeVisible();
});

test('/jobs/<id> from the Business Agent lands on the job', async ({ page }) => {
  await open(page, `/jobs/${JOB.id}`);
  await expect(page).toHaveURL(new RegExp(`/es/jobs/${JOB.id}$`));
});

test('each job has a window poster in three designs, with a code that opens the job', async ({ page }) => {
  for (const design of ['rosa', 'crema', 'matcha']) {
    await page.goto(`/jobs/${JOB.id}/poster?design=${design}`);
    await expect(page.getByTestId('job-poster')).toHaveAttribute('data-design', design);
    await expect(page.getByTestId('job-poster')).toContainText(JOB.title);
    await expect(page.getByTestId('poster-qr')).toHaveAttribute('aria-label', new RegExp(`/es/jobs/${JOB.id}\\?src=poster$`));
  }
});
