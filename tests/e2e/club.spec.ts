import { expect, test, type APIRequestContext, type Page, type Route } from '@playwright/test';
import { SitePage } from './builders/pages';
import { FIXTURE } from './mockFeedsFixture.mjs';

/**
 * Selling the coffee club: the offer on /club and the home page comes from the
 * Business Agent's club feed (stood in by tests/e2e/mockFeeds.mjs, with its own
 * name and price), and the join button signs people in, sends them to checkout,
 * and welcomes them back. The site's own account routes are answered here, in
 * the browser: no spec signs anyone in.
 */

const MOCK_PORT = Number(process.env.MOCK_FEEDS_PORT ?? Number(process.env.PW_PORT ?? 3000) + 89);

async function setClub(request: APIRequestContext, mode: 'open' | 'closed' | 'none' | 'unlimited' | 'daily' | 'weekend' | 'monthly') {
  const res = await request.post(`http://localhost:${MOCK_PORT}/control/club?mode=${mode}`);
  expect(res.ok()).toBe(true);
}

async function open(page: Page, path: string) {
  await new SitePage(page).withPopupDismissed();
  await page.goto(path);
}

/** Answers the join route as the site would, and keeps what it was asked. */
async function answerJoin(page: Page, status: number, body: Record<string, unknown>) {
  const asked: unknown[] = [];
  await page.route('**/api/account/club/join', (route: Route) => {
    asked.push(route.request().postDataJSON());
    return route.fulfill({ status, json: body });
  });
  return asked;
}

// One stand-in club for all of these, switched per test: never two at once.
test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page, request }) => {
  await setClub(request, 'open');
  // The dev server keeps a feed for a minute; this has it read the stand-in afresh.
  await page.setExtraHTTPHeaders({ 'cache-control': 'no-cache' });
});

test.afterAll(async ({ request }) => {
  await setClub(request, 'open');
});

test.describe('the club page', () => {
  test('shows the offer from the Business Agent, how it works, any coffee and cancelling', async ({ page }) => {
    await open(page, '/en/club');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(FIXTURE.club.name);
    const offer = page.getByTestId('club-offer');
    await expect(offer).toContainText('1 coffee a week for €12 a month');
    // Any coffee, with no limit on what it's worth, even though the agent sends one.
    await expect(page.getByTestId('club-small-print')).toHaveText('Any coffee.');
    await expect(offer).not.toContainText('Up to');
    await expect(offer).toContainText('Cancel any time');
    await expect(page.getByTestId('club-step')).toHaveCount(3);
    await expect(page.getByTestId('club-step').first()).toContainText('Sign in here and pay.');
    // No set times: none in the last step either.
    await expect(page.getByTestId('club-step').last()).toContainText('Your coffee’s free, once a week.');
    await expect(page.getByTestId('club-join')).toHaveText('Join the club');
    await expect(page.getByTestId('club-closed')).toHaveCount(0);
  });

  test('is in Spanish too, linked from the header and the footer', async ({ page }) => {
    await open(page, '/es');

    const join = page.getByTestId('header-club');
    await expect(join).toHaveText('Únete al club');
    await expect(page.locator('footer').getByRole('link', { name: 'Club de café' })).toHaveAttribute('href', '/es/club');

    await join.click();
    await expect(page).toHaveURL(/\/es\/club$/, { timeout: 30_000 });
    await expect(page.getByTestId('club-small-print')).toHaveText('Cualquier café.');
    await expect(page.getByTestId('club-join')).toHaveText('Únete al club');
  });

  test('unlimited coffees at set times: the offer and how it works say so, in both languages', async ({ page, request }) => {
    await setClub(request, 'unlimited');
    await open(page, '/en/club');
    const offer = page.getByTestId('club-offer');
    await expect(offer).toContainText('Unlimited coffees for €12 a month*');
    await expect(page.getByTestId('club-small-print')).toHaveText('*Any coffee, 9:00–11:00.');
    await expect(page.getByTestId('club-step').last()).toContainText('whenever you come in, from 9:00–11:00, one per order');
    await expect(page.getByTestId('club-join')).toHaveText('Join the club');
    await open(page, '/es/club');
    await expect(page.getByTestId('club-offer')).toContainText(/Cafés ilimitados por 12\s€ al mes\*/);
    await expect(page.getByTestId('club-small-print')).toHaveText('*Cualquier café, 9:00–11:00.');
  });

  test('one coffee a day: the offer, how it works and the search description say so, in both languages', async ({ page, request }) => {
    await setClub(request, 'daily');
    await open(page, '/en/club');
    const offer = page.getByTestId('club-offer');
    await expect(offer).toContainText('Your daily coffee');
    // The times aren't in the offer line: a star, and the times in the small print.
    await expect(offer).toContainText('1 coffee a day for €12 a month*');
    await expect(offer).not.toContainText('(9:00');
    await expect(page.getByTestId('club-small-print')).toHaveText('*Any coffee, 9:00–10:30.');
    await expect(offer).toContainText('Cancel any time.');
    await expect(offer).not.toContainText('a week');
    await expect(page.getByTestId('club-step').last()).toContainText('Your coffee’s free, once a day, from 9:00–10:30.');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /A coffee on us every day/);
    await expect(page.getByTestId('club-join')).toHaveText('Join the club');
    await open(page, '/es/club');
    await expect(page.getByTestId('club-offer')).toContainText(/1 café al día por 12\s€ al mes\*/);
    await expect(page.getByTestId('club-small-print')).toHaveText('*Cualquier café, 9:00–10:30.');
    await expect(page.getByTestId('club-step').last()).toContainText('Tu café es gratis, una vez al día, en este horario: 9:00–10:30.');
  });

  test('other times at weekends: the small print and the last step say both, in both languages', async ({ page, request }) => {
    await setClub(request, 'weekend');
    await open(page, '/en/club');
    await expect(page.getByTestId('club-small-print')).toContainText('*Any coffee:');
    await expect(page.getByTestId('club-small-print').getByTestId('club-times')).toHaveText(['Mon–Fri 9:00–10:30', 'Sat–Sun 10:00–11:30']);
    await expect(page.getByTestId('club-step').last()).toContainText('Your coffee’s free, once a day.');
    await expect(page.getByTestId('club-step').last().getByTestId('club-times')).toHaveText(['Mon–Fri 9:00–10:30', 'Sat–Sun 10:00–11:30']);
    await open(page, '/es/club');
    await expect(page.getByTestId('club-small-print')).toContainText('*Cualquier café:');
    await expect(page.getByTestId('club-small-print').getByTestId('club-times')).toHaveText(['lun–vie 9:00–10:30', 'sáb–dom 10:00–11:30']);
  });

  test('four coffees a month: the offer, how it works and the search description say so, in both languages', async ({ page, request }) => {
    await setClub(request, 'monthly');
    await open(page, '/en/club');
    const offer = page.getByTestId('club-offer');
    await expect(offer).toContainText('Your monthly coffee');
    await expect(offer).toContainText('4 coffees a month for €12 a month');
    await expect(offer).not.toContainText('a week');
    await expect(page.getByTestId('club-step').last()).toContainText('Your coffee’s free, 4 times a month.');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Coffee on us every month/);
    await open(page, '/es/club');
    await expect(page.getByTestId('club-offer')).toContainText(/4 cafés al mes por 12\s€ al mes/);
  });

  test('while the café isn’t taking members, says so instead of the button', async ({ page, request }) => {
    await setClub(request, 'closed');
    await open(page, '/en/club');

    await expect(page.getByTestId('club-offer')).toContainText('1 coffee a week');
    await expect(page.getByTestId('club-closed')).toHaveText('Not taking new members right now.');
    await expect(page.getByTestId('club-join')).toHaveCount(0);
  });

  test('with no club (404), the header leaves the button out and the page says so', async ({ page, request }) => {
    await setClub(request, 'none');

    await open(page, '/es');
    await expect(page.locator('#visit')).toBeVisible();
    await expect(page.getByTestId('header-club')).toHaveCount(0);

    await page.goto('/en/club');
    await expect(page.getByTestId('club-unavailable')).toContainText('The coffee club isn’t available right now.');
    await expect(page.getByTestId('club-join')).toHaveCount(0);
  });
});

test.describe('the header on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('keeps "Join the club" in the bar, beside the flags, without spilling over', async ({ page }) => {
    await open(page, '/en');
    const join = page.getByTestId('header-club');
    await expect(join).toBeVisible();
    await expect(join).toHaveAttribute('href', '/en/club');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});

test.describe('the header for someone signed in', () => {
  const b64url = (value: string) => Buffer.from(value).toString('base64url');
  /**
   * A stand-in Supabase session in the cookie the browser client reads (the
   * suite's Supabase is e2e.supabase.test, so `sb-e2e-auth-token`). Unexpired,
   * so nothing asks Supabase about it.
   */
  async function plantSession(page: Page, baseURL: string) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const user = { id: 'e2e-user', aud: 'authenticated', role: 'authenticated', email: 'e2e@easybeans.example', app_metadata: {}, user_metadata: {}, created_at: '2026-11-01T00:00:00Z' };
    const jwt = [b64url('{"alg":"HS256","typ":"JWT"}'), b64url(JSON.stringify({ sub: user.id, exp, role: 'authenticated', email: user.email })), 'e2e'].join('.');
    const session = { access_token: jwt, refresh_token: 'e2e-refresh', token_type: 'bearer', expires_in: 3600, expires_at: exp, user };
    await page.context().addCookies([{ name: 'sb-e2e-auth-token', value: `base64-${b64url(JSON.stringify(session))}`, url: baseURL }]);
  }
  const answerClub = (page: Page, club: unknown) =>
    page.route('**/api/account/club', (route) => route.fulfill({ json: { club, wallet: false } }));
  const pass = { standing: 'active', used_this_week: 0, left_this_week: 1, week_start: '2026-11-23', started_on: '2026-11-26', ends_on: null, card_code: '7Q2K9XMB' };

  test('a member sees "My club", to their pass on the account page', async ({ page, baseURL }) => {
    await plantSession(page, baseURL!);
    await answerClub(page, { name: 'E2E Coffee Club', price: 12, currency: 'EUR', coffees_per_week: 1, join_url: null, pass });
    await open(page, '/en');

    const mine = page.getByTestId('header-club');
    await expect(mine).toHaveText('My club');
    await expect(mine).toHaveAttribute('href', '/en/account');

    await open(page, '/es');
    await expect(page.getByTestId('header-club')).toHaveText('Mi club');
  });

  test('not a member: still "Join the club"', async ({ page, baseURL }) => {
    await plantSession(page, baseURL!);
    const asked: string[] = [];
    await page.route('**/api/account/club', (route) => {
      asked.push(route.request().url());
      return route.fulfill({ json: { club: { name: 'E2E Coffee Club', price: 12, currency: 'EUR', coffees_per_week: 1, join_url: 'https://square.link/u/generic', pass: null }, wallet: false } });
    });
    await open(page, '/en');

    await expect.poll(() => asked.length).toBeGreaterThan(0);
    await expect(page.getByTestId('header-club')).toHaveText('Join the club');
    await expect(page.getByTestId('header-club')).toHaveAttribute('href', '/en/club');
  });
});

test.describe('joining', () => {
  test('signed in: asks for their checkout and goes there', async ({ page, baseURL }) => {
    const asked = await answerJoin(page, 200, { url: `${baseURL}/en/about?checkout=e2e` });
    await open(page, '/en/club');

    await page.getByTestId('club-join').click();
    await expect(page).toHaveURL(/checkout=e2e/, { timeout: 30_000 });
    expect(asked).toEqual([{ lang: 'en' }]);
  });

  test('signed out: to sign in, with the way back to carry on joining', async ({ page }) => {
    await answerJoin(page, 401, { error: 'not_signed_in' });
    await page.route('**/api/account', (route) => route.fulfill({ status: 401, json: { error: 'not_signed_in' } }));
    await open(page, '/es/club');

    await page.getByTestId('club-join').click();
    await expect(page).toHaveURL(/\/es\/account\?next=%2Fes%2Fclub%3Fjoin%3D1$/, { timeout: 30_000 });
    await expect(page.getByTestId('club-sign-in-hint')).toBeVisible();
    await expect(page.getByTestId('order-sign-in-hint')).toHaveCount(0);
  });

  test('back from signing in, the join starts by itself, once', async ({ page, baseURL }) => {
    const asked = await answerJoin(page, 200, { url: `${baseURL}/es/about?checkout=resumed` });
    await open(page, '/es/club?join=1');

    await expect(page).toHaveURL(/checkout=resumed/, { timeout: 30_000 });
    expect(asked).toHaveLength(1);
    // "Back" lands on the plain club page, which doesn't send them off again.
    await page.goBack();
    await expect(page).toHaveURL(/\/es\/club$/);
    await expect(page.getByTestId('club-join')).toBeEnabled();
    expect(asked).toHaveLength(1);
  });

  test('back still signed out, it stays put rather than loop to sign-in', async ({ page }) => {
    const asked = await answerJoin(page, 401, { error: 'not_signed_in' });
    await open(page, '/es/club?join=1');

    await expect.poll(() => asked.length).toBe(1);
    await expect(page.getByTestId('club-join')).toBeEnabled();
    await expect(page).toHaveURL(/\/es\/club$/);
  });

  test('already a member: a link to their pass', async ({ page }) => {
    await answerJoin(page, 409, { error: 'already_a_member' });
    await open(page, '/en/club');

    await page.getByTestId('club-join').click();
    await expect(page.getByText('You’re already a member.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'See your pass' })).toHaveAttribute('href', '/en/account');
  });

  test('signed up but the first payment didn’t go through: Try again pays that one, no second sign-up', async ({ page }) => {
    await answerJoin(page, 409, { error: 'payment_failed', pay_url: 'https://app.squareup.com/pay-invoice/e2e' });
    await open(page, '/en/club');

    await page.getByTestId('club-join').click();
    await expect(page.getByText('Your first payment didn’t go through, so you’re not in the club yet.')).toBeVisible();
    await expect(page.getByTestId('club-try-again')).toHaveAttribute('href', 'https://app.squareup.com/pay-invoice/e2e');
    await expect(page.getByTestId('club-join')).toHaveCount(0);
  });

  test('when the checkout can’t be opened, says so and lets them try again', async ({ page }) => {
    await answerJoin(page, 503, { error: 'unavailable' });
    await open(page, '/en/club');

    await page.getByTestId('club-join').click();
    await expect(page.getByTestId('club-offer').getByRole('alert')).toContainText('couldn’t open the checkout');
    await expect(page.getByTestId('club-join')).toBeEnabled();
  });
});

test.describe('the account page', () => {
  const profile = {
    id: 'E2E', emailAddress: 'e2e@easybeans.example', givenName: 'Eva', familyName: 'Prueba',
    phoneNumber: null,
  };
  const offer = { name: 'E2E Coffee Club', price: 12, currency: 'EUR', coffees_per_week: 1 };
  const notYet = { ...offer, join_url: 'https://square.link/u/generic', pass: null };
  const member = {
    ...offer,
    join_url: null,
    pass: {
      standing: 'active', used_this_week: 0, left_this_week: 1, week_start: '2026-11-23',
      started_on: '2026-11-26', ends_on: null, card_code: '7Q2K9XMB',
    },
  };

  /** Signed in, with the club answering `clubs` in turn (the last one from then on); `wallet`: Apple Wallet is set up. */
  async function signedIn(page: Page, clubs: unknown[], { wallet = false } = {}) {
    await page.route('**/api/account', (route) => route.fulfill({ json: { profile } }));
    await page.route('**/api/account/orders', (route) => route.fulfill({ json: { orders: [] } }));
    const reads = { count: 0 };
    await page.route('**/api/account/club', (route) => {
      const club = clubs[Math.min(reads.count, clubs.length - 1)];
      reads.count += 1;
      return route.fulfill({ json: { club, wallet } });
    });
    return reads;
  }

  test('shows no loyalty points or rewards', async ({ page }) => {
    await signedIn(page, [notYet]);
    await open(page, '/en/account');

    await expect(page.getByLabel('First name')).toBeVisible();
    await expect(page.getByRole('heading', { name: /rewards/i })).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/rewards|redeem/i);
  });

  test('a non-member’s join button opens their own checkout, not the generic one', async ({ page, baseURL }) => {
    await signedIn(page, [notYet]);
    const asked = await answerJoin(page, 200, { url: `${baseURL}/en/about?checkout=account` });
    await open(page, '/en/account');

    await page.getByTestId('club-join').click();
    await expect(page).toHaveURL(/checkout=account/, { timeout: 30_000 });
    expect(asked).toEqual([{ lang: 'en' }]);
  });

  test('back from the checkout: welcomed, and re-read until the pass arrives', async ({ page }) => {
    await page.clock.install();
    const reads = await signedIn(page, [notYet, notYet, member]);
    await open(page, '/en/account?club=joined');

    const welcome = page.getByTestId('club-welcome');
    await expect(welcome).toContainText('Welcome to the club');
    await expect(welcome).toContainText('Setting up your membership…');
    // No second payment while the first catches up.
    await expect(page.getByTestId('club-join')).toHaveCount(0);

    await expect(async () => {
      await page.clock.runFor(15_000);
      await expect(page.getByText('This week’s coffee is ready.')).toBeVisible({ timeout: 500 });
    }).toPass();

    await expect(welcome).not.toContainText('Setting up');
    await expect(page).toHaveURL(/\/en\/account$/);
    // Once the pass is here, no more asking.
    const done = reads.count;
    await page.clock.runFor(60_000);
    expect(reads.count).toBe(done);
  });

  test('the pass shows their email right above the barcode, for the team to check', async ({ page }) => {
    await signedIn(page, [member]);
    await open(page, '/en/account');

    const email = page.getByTestId('club-pass-email');
    const barcode = page.getByRole('img', { name: /Barcode for member code/ });
    await expect(email).toHaveText(profile.emailAddress);
    await expect(barcode).toBeVisible();
    const [above, bars] = [await email.boundingBox(), await barcode.boundingBox()];
    expect(above!.y + above!.height).toBeLessThanOrEqual(bars!.y);
    // Nothing in between: the email sits straight on top of the bars.
    expect(bars!.y - (above!.y + above!.height)).toBeLessThan(24);
  });

  test.describe('cancelling the membership', () => {
    const leaving = { ...member, pass: { ...member.pass, standing: 'ending', ends_on: '2026-12-25' } };
    /** Answers the cancel, counting how often it's asked. */
    async function answerCancel(page: Page, status: number, json: unknown) {
      const asked: string[] = [];
      await page.route('**/api/account/club/cancel', (route) => {
        asked.push(route.request().method());
        return route.fulfill({ status, json });
      });
      return asked;
    }

    test('a member cancels, just above deleting the account: asked first, then told until when it runs', async ({ page }) => {
      await signedIn(page, [member]);
      const asked = await answerCancel(page, 200, { cancelled: true, ends_on: '2026-12-25' });
      await open(page, '/en/account');

      const section = page.getByTestId('club-cancel');
      const button = section.getByRole('button', { name: 'Cancel my membership' });
      await expect(button).toBeVisible();
      const [cancel, erase] = [await button.boundingBox(), await page.getByRole('button', { name: 'Delete my account' }).boundingBox()];
      expect(cancel!.y + cancel!.height).toBeLessThan(erase!.y);

      // Changing their mind sends nothing.
      await button.click();
      const dialog = page.getByRole('dialog', { name: 'Cancel your coffee club membership?' });
      await dialog.getByRole('button', { name: 'Keep my membership' }).click();
      await expect(dialog).toHaveCount(0);
      expect(asked).toEqual([]);

      await signedIn(page, [leaving]);
      await button.click();
      await dialog.getByRole('button', { name: 'Yes, cancel it' }).click();
      await expect(section).toContainText('Your membership is cancelled. It runs until 25 December');
      await expect(button).toHaveCount(0);
      expect(asked).toEqual(['POST']);
      // The pass is read again: it still works, and says when it ends.
      await expect(page.getByTestId('club-pass')).toContainText('Ends 25 December.');
      await expect(page.getByRole('img', { name: /Barcode for member code/ })).toBeVisible();
    });

    test('when it can’t be cancelled, says so, and the button stays', async ({ page }) => {
      await signedIn(page, [member]);
      await answerCancel(page, 503, { error: 'unavailable' });
      await open(page, '/en/account');

      const section = page.getByTestId('club-cancel');
      await section.getByRole('button', { name: 'Cancel my membership' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Yes, cancel it' }).click();
      await expect(section.getByRole('alert')).toContainText('We couldn’t cancel it just now.');
      await expect(section).not.toContainText('is cancelled');
      await expect(section.getByRole('button', { name: 'Cancel my membership' })).toBeEnabled();
    });

    test('cancelled already: until when, with no button, in Spanish too', async ({ page }) => {
      await signedIn(page, [leaving]);
      await open(page, '/es/account');

      await expect(page.getByTestId('club-cancel')).toContainText('Tu suscripción está cancelada. Sigue hasta el 25 de diciembre');
      await expect(page.getByTestId('club-cancel').getByRole('button')).toHaveCount(0);
    });

    /** Answers deleting the account, counting how often it's asked. */
    async function answerDelete(page: Page, status: number, json: unknown) {
      const asked: string[] = [];
      await page.route('**/api/account', (route) => {
        if (route.request().method() !== 'DELETE') return route.fallback();
        asked.push('DELETE');
        return route.fulfill({ status, json });
      });
      return asked;
    }

    test('an active member can’t delete their account: told to cancel first', async ({ page }) => {
      await signedIn(page, [member]);
      const asked = await answerDelete(page, 200, { ok: true });
      await open(page, '/en/account');
      await expect(page.getByTestId('club-cancel')).toBeVisible();

      await page.getByRole('button', { name: 'Delete my account' }).click();
      const dialog = page.getByRole('dialog', { name: 'Cancel your coffee club membership first' });
      await expect(dialog).toContainText('your account can’t be deleted yet');
      await expect(dialog.getByRole('button', { name: 'Yes, delete everything' })).toHaveCount(0);
      await dialog.getByRole('button', { name: 'OK' }).click();
      await expect(dialog).toHaveCount(0);
      expect(asked).toEqual([]);
    });

    test('the server refusing over a membership this page didn’t know of says the same', async ({ page }) => {
      await signedIn(page, [notYet]);
      const asked = await answerDelete(page, 409, { error: 'active_membership' });
      await open(page, '/en/account');

      await page.getByRole('button', { name: 'Delete my account' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Yes, delete everything' }).click();
      await expect(page.getByRole('dialog', { name: 'Cancel your coffee club membership first' })).toBeVisible();
      expect(asked).toEqual(['DELETE']);
    });

    test('once cancelled, deleting asks "are you sure" first, and only a yes deletes', async ({ page }) => {
      await signedIn(page, [leaving]);
      const asked = await answerDelete(page, 200, { ok: true });
      await open(page, '/en/account');
      await expect(page.getByTestId('club-cancel')).toContainText('is cancelled');

      const button = page.getByRole('button', { name: 'Delete my account' });
      await button.click();
      const dialog = page.getByRole('dialog', { name: 'Are you sure you want to delete your account?' });
      await expect(dialog).toContainText('You’ll also lose your coffee club pass');
      await dialog.getByRole('button', { name: 'Keep my account' }).click();
      await expect(dialog).toHaveCount(0);
      expect(asked).toEqual([]);

      await button.click();
      await dialog.getByRole('button', { name: 'Yes, delete everything' }).click();
      await expect(page.getByText('All gone. You are signed out')).toBeVisible();
      expect(asked).toEqual(['DELETE']);
    });

    test('not a member: nothing to cancel', async ({ page }) => {
      await signedIn(page, [notYet]);
      await open(page, '/en/account');

      await expect(page.getByTestId('club-join')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Delete my account' })).toBeVisible();
      await expect(page.getByTestId('club-cancel')).toHaveCount(0);
    });
  });

  const PAY = 'https://app.squareup.com/pay-invoice/e2e';
  /** Signed up, the card declined: not a member, so no pass, and the agent no longer offers to join. */
  const declined = { ...offer, join_url: null, pass: null, payment_failed: { first_month: true, pay_url: PAY } };

  test('a sign-up whose payment didn’t go through: no pass or barcode, and Try again on Square’s page', async ({ page }) => {
    await signedIn(page, [declined]);
    await open(page, '/en/account');

    const failed = page.getByTestId('club-payment-failed');
    await expect(failed).toContainText('Your payment didn’t go through');
    await expect(failed).toContainText('Try again, with the same card or another one.');
    await expect(page.getByTestId('club-try-again')).toHaveAttribute('href', PAY);
    await expect(page.getByRole('img', { name: /Barcode/ })).toHaveCount(0);
    await expect(page.getByText('Member code')).toHaveCount(0);
    await expect(page.getByTestId('club-join')).toHaveCount(0);
  });

  test('joining is one sale in Google Analytics, for a visitor who allows it', async ({ page }) => {
    await page.route('**/api/analytics', (route) => route.fulfill({ json: { version: 1, measurement_id: 'G-E2ETEST001' } }));
    await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('ebc:analytics-consent', JSON.stringify({ answer: 'yes', at: Date.now() }));
      const items = [{ item_id: 'coffee-club', item_name: 'Club', price: 12, quantity: 1 }];
      localStorage.setItem('ebc:analytics-checkout', JSON.stringify({ kind: 'club', items, currency: 'EUR', id: 'join-1', at: Date.now() }));
    });
    await signedIn(page, [member]);
    await open(page, '/en/account?club=joined');

    const sales = () => page.evaluate(() => (window.dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>)).filter((a) => a[1] === 'purchase').map((a) => a[2]));
    await expect.poll(sales).toHaveLength(1);
    expect((await sales())[0]).toMatchObject({ transaction_id: 'join-1', value: 12, currency: 'EUR' });
  });

  test('back from the checkout with the card declined: told so straight away, not welcomed, no more asking', async ({ page }) => {
    await page.clock.install();
    const reads = await signedIn(page, [declined]);
    await open(page, '/en/account?club=joined');

    await expect(page.getByTestId('club-try-again')).toHaveAttribute('href', PAY);
    await expect(page.getByTestId('club-welcome')).toHaveCount(0);
    await expect(page).toHaveURL(/\/en\/account$/);
    const done = reads.count;
    await page.clock.runFor(60_000);
    expect(reads.count).toBe(done);
  });

  test('a member whose month didn’t go through: no barcode (even with a code), and Pay now', async ({ page }) => {
    const owed = {
      ...member,
      pass: { ...member.pass, standing: 'payment_failed', left_this_week: 0 },
      payment_failed: { first_month: false, pay_url: PAY },
    };
    await signedIn(page, [owed]);
    await open(page, '/en/account');

    await expect(page.getByText('Your last payment didn’t go through, so your coffees are on hold.')).toBeVisible();
    await expect(page.getByTestId('club-pay-now')).toHaveAttribute('href', PAY);
    await expect(page.getByRole('img', { name: /Barcode/ })).toHaveCount(0);
    await expect(page.getByText('Show this at the counter when you order.')).toHaveCount(0);
  });

  test('a payment owed without Square’s page: where to find it instead', async ({ page }) => {
    await signedIn(page, [{ ...declined, payment_failed: { first_month: true, pay_url: null } }]);
    await open(page, '/en/account');

    await expect(page.getByTestId('club-payment-failed')).toContainText('Use the payment link in Square’s email');
    await expect(page.getByTestId('club-try-again')).toHaveCount(0);
  });

  test('an unlimited member: their free coffee ready at the times, one per order, with their barcode', async ({ page }) => {
    const hours = { from: '09:00', to: '11:00', days: [1, 2, 3, 4, 5, 6, 7] };
    await signedIn(page, [{ ...member, unlimited: true, hours }]);
    await open(page, '/en/account');

    await expect(page.getByText('Your free coffee is ready, one per order.')).toBeVisible();
    await expect(page.getByTestId('club-pass-times')).toHaveText('9:00–11:00');
    await expect(page.getByRole('img', { name: 'Barcode for member code 7Q2K 9XMB' })).toBeVisible();
  });

  test('not a member of an unlimited club: how to join says unlimited', async ({ page }) => {
    await signedIn(page, [{ ...notYet, unlimited: true, hours: { from: '09:00', to: '11:00', days: [1, 2, 3, 4, 5] } }]);
    await open(page, '/en/account');

    await expect(page.getByRole('region', { name: 'E2E Coffee Club' })).toContainText('Unlimited coffees (9:00–11:00, Mon–Fri) for €12.00 a month');
  });

  test('other times at weekends: the pass says both', async ({ page }) => {
    const hours = { from: '09:00', to: '10:30', days: [1, 2, 3, 4, 5, 6, 7], weekend: { from: '10:00', to: '11:30' } };
    await signedIn(page, [{ ...member, daily: true, coffees_per_week: 7, hours }]);
    await open(page, '/en/account');

    await expect(page.getByText('Today’s coffee is ready.', { exact: true })).toBeVisible();
    await expect(page.getByTestId('club-pass-times').locator('> *')).toHaveText(['Weekdays 9:00–10:30', 'Weekends 10:00–11:30']);
  });

  test('a member of a club of one a day: today’s coffee ready, then had until tomorrow', async ({ page }) => {
    await signedIn(page, [{ ...member, daily: true, coffees_per_week: 7, pass: { ...member.pass, used_this_week: 2, left_this_week: 1 } }]);
    await open(page, '/en/account');
    await expect(page.getByText('Today’s coffee is ready.')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Barcode for member code 7Q2K 9XMB' })).toBeVisible();
  });

  test('a member of a club of one a day who’s had today’s: the next one tomorrow', async ({ page }) => {
    await signedIn(page, [{ ...member, daily: true, coffees_per_week: 7, pass: { ...member.pass, used_this_week: 3, left_this_week: 0 } }]);
    await open(page, '/en/account');
    await expect(page.getByText('Today’s coffee: had. The next one’s yours tomorrow.')).toBeVisible();
  });

  test('not a member of a club of one a day: how to join says a coffee a day', async ({ page }) => {
    await signedIn(page, [{ ...notYet, daily: true, coffees_per_week: 7 }]);
    await open(page, '/en/account');

    await expect(page.getByRole('region', { name: 'E2E Coffee Club' })).toContainText('A coffee a day for €12.00 a month');
  });

  test('a member of a club of two a day: how many are left today, then all had until tomorrow', async ({ page }) => {
    const twoADay = { ...member, coffees: 2, period: 'day', coffees_per_week: 14 };
    await signedIn(page, [{ ...twoADay, pass: { ...member.pass, used_this_week: 3, used_in_period: 1, left_this_week: 1 } }]);
    await open(page, '/en/account');
    await expect(page.getByText('1 of 2 coffees left today.')).toBeVisible();
    await signedIn(page, [{ ...twoADay, pass: { ...member.pass, used_this_week: 4, used_in_period: 2, left_this_week: 0 } }]);
    await open(page, '/en/account');
    await expect(page.getByText('All 2 coffees had today. More tomorrow.')).toBeVisible();
  });

  test('a member of a club of four a month: how many are left this month, then more on the 1st', async ({ page }) => {
    const fourAMonth = { ...member, coffees: 4, period: 'month', coffees_per_week: 1 };
    await signedIn(page, [{ ...fourAMonth, pass: { ...member.pass, used_this_week: 1, used_in_period: 3, left_this_week: 1 } }]);
    await open(page, '/en/account');
    await expect(page.getByText('1 of 4 coffees left this month.')).toBeVisible();
    await signedIn(page, [{ ...fourAMonth, pass: { ...member.pass, used_this_week: 1, used_in_period: 4, left_this_week: 0 } }]);
    await open(page, '/en/account');
    await expect(page.getByText('All 4 coffees had this month. More on the 1st.')).toBeVisible();
  });

  test('not a member of a club of four a month: how to join says so', async ({ page }) => {
    await signedIn(page, [{ ...notYet, coffees: 4, period: 'month', coffees_per_week: 1 }]);
    await open(page, '/en/account');

    await expect(page.getByRole('region', { name: 'E2E Coffee Club' })).toContainText('4 coffees a month for €12.00 a month');
  });

  test('a member who is paid up still gets the barcode', async ({ page }) => {
    await signedIn(page, [member]);
    await open(page, '/en/account');

    await expect(page.getByRole('img', { name: 'Barcode for member code 7Q2K 9XMB' })).toBeVisible();
    await expect(page.getByTestId('club-pay-now')).toHaveCount(0);
  });

  test.describe('on an iPhone', () => {
    test.use({
      viewport: { width: 390, height: 844 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    });

    test('a member can add their pass to Apple Wallet, in their language', async ({ page }) => {
      await signedIn(page, [member], { wallet: true });
      await open(page, '/en/account');

      await expect(page.getByTestId('club-add-to-wallet')).toHaveText('Add to Apple Wallet');
      await expect(page.getByTestId('club-add-to-wallet')).toHaveAttribute('href', '/api/account/club/wallet?lang=en');
    });

    test('no Wallet button while Apple Wallet isn’t set up, or a month is owed', async ({ page }) => {
      const owed = { ...member, pass: { ...member.pass, standing: 'payment_failed', left_this_week: 0 } };
      await signedIn(page, [member]);
      await open(page, '/en/account');
      await expect(page.getByRole('img', { name: /Barcode/ })).toBeVisible();
      await expect(page.getByTestId('club-add-to-wallet')).toHaveCount(0);

      await signedIn(page, [owed], { wallet: true });
      await open(page, '/en/account');
      await expect(page.getByText('Your last payment didn’t go through', { exact: false })).toBeVisible();
      await expect(page.getByTestId('club-add-to-wallet')).toHaveCount(0);
    });
  });

  test('not on an Apple device: no Wallet button', async ({ page }) => {
    await signedIn(page, [member], { wallet: true });
    await open(page, '/en/account');
    await expect(page.getByRole('img', { name: /Barcode/ })).toBeVisible();
    await expect(page.getByTestId('club-add-to-wallet')).toHaveCount(0);
  });

  /**
   * Staying up: the Business Agent can't be asked (it's down, or the request never comes back). A member must still
   * have their barcode to show at the counter.
   */
  test.describe('while the Business Agent can’t be asked', () => {
    const UNAVAILABLE = { json: { club: null, unavailable: true, wallet: false } };

    /** Signed in; the club answers `answers` in turn (the last one from then on). */
    async function signedInWith(page: Page, answers: Array<Parameters<Route['fulfill']>[0] | 'abort'>) {
      await page.route('**/api/account', (route) => route.fulfill({ json: { profile } }));
      await page.route('**/api/account/orders', (route) => route.fulfill({ json: { orders: [] } }));
      const reads = { count: 0 };
      await page.route('**/api/account/club', (route) => {
        const answer = answers[Math.min(reads.count, answers.length - 1)];
        reads.count += 1;
        return answer === 'abort' ? route.abort() : route.fulfill(answer);
      });
      return reads;
    }
    const barcode = (page: Page) => page.getByRole('img', { name: /Barcode for member code 7Q2K 9XMB/ });

    for (const [how, failure] of [
      ['says it couldn’t ask', UNAVAILABLE],
      ['answers 500', { status: 500, json: { error: 'request_failed' } }],
      ['never answers', 'abort'],
    ] as const) {
      test(`a member who has seen their pass still gets their barcode when the site ${how}`, async ({ page }) => {
        // A visit while all is well: the pass is read, and kept in this browser.
        await signedInWith(page, [{ json: { club: member, wallet: false } }]);
        await open(page, '/en/account');
        await expect(barcode(page)).toBeVisible();
        await expect(page.getByText('This week’s coffee is ready.')).toBeVisible();

        // The next visit, the agent down.
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await signedInWith(page, [failure]);
        await page.reload();

        await expect(barcode(page)).toBeVisible();
        await expect(page.getByTestId('club-pass-email')).toHaveText(profile.emailAddress);
        await expect(page.getByTestId('club-pass')).toContainText('7Q2K 9XMB');
        // This week's coffee can't be known, so it isn't claimed either way.
        await expect(page.getByTestId('club-pass-kept')).toHaveText('Your pass still works. We couldn’t check today’s coffee just now.');
        await expect(page.getByTestId('club-pass')).not.toContainText('coffee is ready');
      });
    }

    test('asks again by itself, and shows the live pass once the agent is back', async ({ page }) => {
      await page.clock.install();
      const reads = await signedInWith(page, [UNAVAILABLE, UNAVAILABLE, { json: { club: member, wallet: false } }]);
      await open(page, '/en/account');

      await expect(async () => {
        await page.clock.runFor(5_000);
        await expect(page.getByText('This week’s coffee is ready.')).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 30_000 });
      await expect(barcode(page)).toBeVisible();
      await expect(page.getByTestId('club-pass-kept')).toHaveCount(0);

      // Answered: no more asking.
      const done = reads.count;
      await page.clock.runFor(5 * 60_000);
      expect(reads.count).toBe(done);
    });

    test('someone else signing in on the same phone never sees the pass that was kept', async ({ page }) => {
      await signedInWith(page, [{ json: { club: member, wallet: false } }]);
      await open(page, '/en/account');
      await expect(barcode(page)).toBeVisible();

      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await page.route('**/api/account', (route) => route.fulfill({ json: { profile: { ...profile, emailAddress: 'other@easybeans.example' } } }));
      await page.route('**/api/account/orders', (route) => route.fulfill({ json: { orders: [] } }));
      await page.route('**/api/account/club', (route) => route.fulfill(UNAVAILABLE));
      await page.reload();

      await expect(page.getByLabel('First name')).toBeVisible();
      await expect(page.getByTestId('club-pass')).toHaveCount(0);
    });

    test('a clear "not a member" replaces a kept pass: an ended membership doesn’t linger', async ({ page }) => {
      await signedInWith(page, [{ json: { club: member, wallet: false } }]);
      await open(page, '/en/account');
      await expect(barcode(page)).toBeVisible();

      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await signedInWith(page, [{ json: { club: notYet, wallet: false } }]);
      await page.reload();
      await expect(page.getByTestId('club-join')).toBeVisible();
      await expect(page.getByTestId('club-pass')).toHaveCount(0);

      // And the agent down after that: nothing kept to fall back on.
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      const reads = await signedInWith(page, [UNAVAILABLE]);
      await page.reload();
      await expect(page.getByLabel('First name')).toBeVisible();
      await expect.poll(() => reads.count).toBeGreaterThanOrEqual(1);
      await expect(page.getByTestId('club-pass')).toHaveCount(0);
    });

    test('with no pass ever read, the rest of the account page is unharmed', async ({ page }) => {
      await signedInWith(page, [UNAVAILABLE]);
      await open(page, '/en/account');
      await expect(page.getByLabel('First name')).toBeVisible();
      await expect(page.getByTestId('club-pass')).toHaveCount(0);
    });
  });

  test('previous orders: nothing for someone who never ordered', async ({ page }) => {
    await signedIn(page, [notYet]);
    const read = page.waitForResponse('**/api/account/orders');
    await open(page, '/en/account');
    await read;
    await expect(page.getByLabel('First name')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Previous orders' })).toHaveCount(0);
  });

  test('previous orders: Reorder fills the cart and says what can’t be had', async ({ page }) => {
    await signedIn(page, [notYet]);
    const order = {
      token: 'a'.repeat(32), orderNumber: '9ZX81K', createdAt: '2026-12-20T10:00:00.000Z', status: 'collected',
      totalCents: 940, currency: 'EUR', items: ['2 × Flat white', 'Croissant'],
    };
    await page.route('**/api/account/orders', (route) => route.fulfill({ json: { orders: [order] } }));
    await page.route('**/api/account/orders/*/reorder*', (route) =>
      route.fulfill({
        json: {
          lines: [{
            itemId: 'I', itemName: 'Flat white', variationId: 'V', variationName: 'Hot', modifierIds: [], modifierNames: ['Oat'],
            quantity: 2, unitPriceCents: 320, kind: 'drink',
          }],
          missing: ['Croissant'],
        },
      }),
    );
    await open(page, '/en/account');

    await expect(page.getByRole('heading', { name: 'Previous orders' })).toBeVisible();
    await page.getByRole('button', { name: 'Reorder' }).click();
    const cart = page.getByRole('dialog');
    await expect(cart).toContainText('Flat white');
    await expect(cart).toContainText('€6.40');
    await expect(page.getByText('Not available right now: Croissant.')).toBeAttached();
  });

  test('the profile asks for a name and a phone, never a birthday or an address', async ({ page }) => {
    await signedIn(page, [notYet]);
    await open(page, '/en/account');

    await expect(page.getByLabel('First name')).toBeVisible();
    await expect(page.getByLabel(/phone/i)).toBeVisible();
    for (const gone of [/birthday/i, /street address/i, /apartment/i, /town or city/i, /postcode/i]) {
      await expect(page.getByLabel(gone)).toHaveCount(0);
    }
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
  });

  test('after three minutes without a pass, stops asking and says what to do', async ({ page }) => {
    await page.clock.install();
    const reads = await signedIn(page, [notYet]);
    await open(page, '/en/account?club=joined');
    const welcome = page.getByTestId('club-welcome');
    await expect(welcome).toContainText('Setting up your membership…');

    await expect(async () => {
      await page.clock.runFor(15_000);
      await expect(welcome).toContainText('taking longer than usual', { timeout: 500 });
    }).toPass({ timeout: 40_000 });

    // The first read, then one every 15 s for 3 minutes. (The dev server's
    // strict mode runs the first one twice.)
    const done = reads.count;
    expect(done).toBeGreaterThanOrEqual(13);
    expect(done).toBeLessThanOrEqual(14);
    await page.clock.runFor(60_000);
    expect(reads.count).toBe(done);
    await expect(page.getByTestId('club-join')).toHaveCount(0);
  });
});
