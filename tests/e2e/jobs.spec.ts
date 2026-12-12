import { expect, test, type Page } from '@playwright/test';
import { SitePage } from './builders/pages';
import { FIXTURE } from './mockFeedsFixture.mjs';
import { JOBS_ON_SITE } from '../../src/features/jobs/onSite';

test.skip(!JOBS_ON_SITE, 'the jobs pages are off (src/features/jobs/onSite.ts)');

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

test('the jobs page names no opening, just how to send a CV; a job’s own page still works', async ({ page }) => {
  await open(page, '/en/jobs');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jobs');
  await expect(page.getByTestId('jobs-list')).toHaveCount(0);
  await expect(page.getByText(JOB.title)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Barista', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Send us your CV' })).toBeVisible();
  await page.goto(`/en/jobs/${JOB.id}`);
  await expect(page.getByTestId('job-title')).toHaveText(JOB.title);
});

test('the café’s barista job keeps its own page, part time, even when the agent doesn’t list it', async ({ page }) => {
  let sent: string | null = null;
  await page.route('**/api/jobs/apply', async (route) => {
    sent = route.request().postData();
    await route.fulfill({ status: 200, json: { ok: true, again: false } });
  });
  await open(page, `/en/jobs/${BARISTA_ID}`);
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

test('they pick the languages they speak from a list, or type one, each with how well they speak it', async ({ page }) => {
  let sent: string | null = null;
  await page.route('**/api/jobs/apply', async (route) => {
    sent = route.request().postData();
    await route.fulfill({ status: 200, json: { ok: true, again: false } });
  });
  await open(page, `/es/jobs/${JOB.id}`);
  const form = page.getByTestId('apply-form');
  await form.getByLabel('Tu Instagram').fill('@itselmus');
  const languages = form.getByTestId('apply-languages');
  const add = languages.getByRole('combobox', { name: 'Añade un idioma' });
  // None listed until they open the list.
  await expect(languages.getByTestId('apply-language')).toHaveCount(0);
  await expect(page.getByRole('option')).toHaveCount(0);

  await add.click();
  await page.getByRole('option', { name: 'Español' }).click();
  await add.click();
  await page.getByRole('option', { name: 'Inglés' }).click();
  // A language already added is not offered again.
  await add.click();
  await expect(page.getByRole('option', { name: 'Español' })).toHaveCount(0);
  await add.fill('Catalán');
  await add.press('Enter');
  await expect(languages.getByTestId('apply-language')).toHaveCount(3);

  await languages.getByRole('combobox', { name: 'Nivel: Español' }).click();
  await page.getByRole('option', { name: 'Nativo' }).click();
  await languages.getByRole('combobox', { name: 'Nivel: Inglés' }).click();
  await page.getByRole('option', { name: 'Fluido' }).click();
  await languages.getByRole('button', { name: 'Quitar Catalán' }).click();
  await add.fill('Catalán');
  await add.press('Enter');
  await languages.getByRole('combobox', { name: 'Nivel: Catalán' }).click();
  await page.getByRole('option', { name: 'Básico' }).click();

  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Enviar mi solicitud' }).click();
  await expect(page.getByTestId('apply-done')).toBeVisible();
  for (const l of ['Spanish (Native)', 'English (Fluent)', 'Catalán (Basic)']) expect(sent).toContain(l);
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
