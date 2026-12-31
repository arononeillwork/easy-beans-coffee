import { expect, test } from '@playwright/test';
import { HomePage, OrderPage } from './builders/pages';
import { priceBookFixture } from './builders/menuBuilder';

/**
 * The site shell and home-page details the café asked for in October 2026:
 * the phone menu, the pinned offer banner, flags for language, arrows on the
 * home menu, no TikTok link, and "All" in the newsletter popup.
 */

test.describe('phone menu', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('sits top right and lists every page with its icon, account included', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    const button = page.getByRole('button', { name: 'Menu', exact: true });
    const box = await button.boundingBox();
    expect(box && box.x + box.width).toBeGreaterThan(390 - 40);

    // Language, as flags, on the bar itself; the basket is not on the bar.
    const bar = page.locator('header');
    await expect(bar.getByRole('link', { name: 'English' })).toBeVisible();
    await expect(bar.getByRole('link', { name: 'English' }).locator('svg')).toHaveCount(1);
    await expect(bar.getByRole('button', { name: 'Tu pedido' })).toBeHidden();

    await button.click();
    for (const [key, name] of [
      ['menu', 'Menú'],
      ['shop', 'Tienda'],
      ['story', 'Sobre nosotros'],
      ['findUs', 'Visítanos'],
      ['jobs', 'Empleo'],
      ['account', 'Mi cuenta'],
    ] as const) {
      const item = page.getByTestId(`drawer-${key}`);
      await expect(item).toContainText(name);
      await expect(item.locator('svg')).toHaveCount(1);
    }
    // The basket is in the menu instead, and opens the cart.
    await expect(page.getByTestId('drawer-cart')).toContainText('Tu pedido');
    await expect(page.getByTestId('drawer-cart').locator('svg')).toHaveCount(1);

    // "Menú" is the menu to read; ordering for collection has its own button.
    await expect(page.getByTestId('drawer-menu')).toHaveAttribute('href', '/es/menu');
    await expect(page.getByTestId('drawer-account')).toHaveAttribute('href', '/es/account');
    await page.getByTestId('drawer-account').click();
    // The dev server compiles /account on first visit, so allow it time.
    await expect(page).toHaveURL(/\/es\/account$/, { timeout: 30_000 });
  });

  test('opens the basket from the menu', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByTestId('drawer-cart').click();
    await expect(page.getByTestId('drawer-cart')).toBeHidden();
    await expect(page.getByRole('dialog').filter({ hasText: 'Tu pedido' })).toBeVisible();
  });
});

test.describe('computer bar', () => {
  // The narrowest screen that gets the bar rather than the phone menu, in
  // Spanish, whose words are the longest.
  test.use({ viewport: { width: 900, height: 800 } });

  test('has Jobs beside the other pages, fitting a small laptop', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    const jobs = page.locator('header nav').first().getByRole('link', { name: 'Empleo' });
    await expect(jobs).toBeVisible();
    await expect(jobs).toHaveAttribute('href', '/es/jobs');
    // Everything on the bar fits: the page never scrolls sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    await jobs.click();
    await expect(page).toHaveURL(/\/es\/jobs$/, { timeout: 30_000 });
    await expect(page.locator('header nav').first().getByRole('link', { name: 'Empleo' })).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('site shell', () => {
  test('the offer banner stays at the top while scrolling', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    await page.locator('#visit').scrollIntoViewIfNeeded();
    const banner = page.getByRole('button', { name: /suscríbete/i });
    await expect(banner).toBeInViewport();
    const box = await banner.boundingBox();
    expect(box?.y ?? 999).toBeLessThan(10);
  });

  test('language switch shows flags, not EN/ES', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    const english = page.getByRole('link', { name: 'English' }).first();
    await expect(english.locator('svg')).toHaveCount(1);
    await expect(page.locator('header')).not.toContainText(/\bEN\b|\bES\b/);
  });

  test('nav words survive browser translation (Menú, not Carta)', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    await expect(page.locator('header nav').first()).toContainText('Menú');
    await expect(page.locator('body')).not.toContainText('Carta');
  });
});

test.describe('home page sections', () => {
  test('the menu is a click away from the hero, with no menu strip on the page', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    await expect(page.getByTestId('board-arrow-right')).toHaveCount(0);
    await page.getByRole('main').locator('a[href="/es/menu"]').first().click();
    await expect(page).toHaveURL(/\/es\/menu$/);
  });

  test('"More on Instagram" is under the Instagram posts, not on the café film', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    await expect(page.locator('section[aria-labelledby="film-title"]').getByRole('link')).toHaveCount(0);
    const social = page.locator('section[aria-labelledby="social-title"]');
    const more = social.getByRole('link', { name: /Más en Instagram|More on Instagram/ });
    await expect(more).toHaveAttribute('href', /instagram\.com/);
    const lastPost = (await social.getByTestId('social-post').last().boundingBox())!;
    expect((await more.boundingBox())!.y).toBeGreaterThanOrEqual(lastPost.y + lastPost.height);
  });

  test('no TikTok link beside the Instagram section', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    const social = page.locator('section[aria-labelledby="social-title"]');
    await expect(social.getByRole('link', { name: /tiktok/i })).toHaveCount(0);
  });

  test('the visit section shows the rating on the photo and the open state', async ({ page }) => {
    const home = new HomePage(page);
    await home.withPopupDismissed();
    await home.open();

    const visit = page.locator('#visit');
    await expect(visit.getByTestId('google-rating')).toBeVisible();
    await expect(visit.getByTestId('open-now')).toBeVisible();
    await expect(visit.getByTestId('amenities')).toContainText('Perros bienvenidos');
  });
});

test.describe('newsletter popup', () => {
  test('shows the topics set up in the Business Agent, in the page’s language', async ({ page }) => {
    const home = new HomePage(page);
    await home.open();

    const popup = home.popup();
    await expect(popup).toBeVisible();
    const topics = popup.locator('.MuiChip-root:not([data-testid="interests-all"])');
    // The stand-in agent (tests/e2e/mockFeeds.mjs) has "Latte art", which the site's own list doesn't.
    await expect(topics).toHaveText(['Trucos de café', 'Aprender inglés', 'Ofertas', 'Arte latte']);
  });

  test('"Todo" selects every topic, and clears them again', async ({ page }) => {
    const home = new HomePage(page);
    await home.open();

    const popup = home.popup();
    await expect(popup).toBeVisible();
    const all = popup.getByTestId('interests-all');
    const topics = popup.locator('.MuiChip-root:not([data-testid="interests-all"])');

    await all.click();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    for (const chip of await topics.all()) await expect(chip).toHaveAttribute('aria-pressed', 'true');

    await all.click();
    for (const chip of await topics.all()) await expect(chip).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('menu page header offset', () => {
  test('the order page still opens on the studio under the pinned header', async ({ page }) => {
    const order = new OrderPage(page);
    await order.withPopupDismissed();
    await order.withPrices(priceBookFixture());
    await order.open();
    await expect(order.drinkName()).toBeInViewport();
  });
});
