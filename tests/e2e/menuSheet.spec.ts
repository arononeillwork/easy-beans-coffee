import { expect, test } from '@playwright/test';
import { SitePage } from './builders/pages';

/**
 * The menu to read, at /menu, laid out like the printed one.
 *
 * The e2e server has neither Square nor the Business Agent's menu feed (see
 * playwright.config.ts), so this is the menu the site falls back on: the
 * board in features/menu/drinks, without prices. What must hold either way:
 * /menu is a page of its own again, not a redirect to ordering, and it hands
 * anyone who wants to order on to /order.
 */
test.describe('the menu', () => {
  test('is its own page, with the drinks on it and a way to order', async ({ page }) => {
    await new SitePage(page).withPopupDismissed();
    await page.goto('/es/menu');

    await expect(page).toHaveURL(/\/es\/menu$/);
    // No masthead: the sheets start under the header. The h1 is still there,
    // for screen readers, but there's no roundel, title or intro line to see.
    await expect(page.getByRole('heading', { level: 1, name: 'Menú' })).toHaveCount(1);
    await expect(page.locator('main img[src="/logo.png"]')).toHaveCount(0);
    await expect(page.getByText('Todo lo que preparamos')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Bebidas' })).toBeVisible();
    await expect(page.locator('#drinks')).toContainText('Flat White');

    // Jump links to each page of the menu, then the way to order.
    const jump = page.getByRole('navigation', { name: 'Partes del menú' });
    await expect(jump.getByRole('link', { name: 'Bebidas' })).toHaveAttribute('href', '#drinks');
    await expect(jump.getByRole('link', { name: 'Pedir para recoger' })).toHaveAttribute('href', '/es/order');
  });

  test('has the newsletter bar but no popup, as people scan it to read the menu', async ({ page }) => {
    // No popup dismissed beforehand: a first visit, from the table QR code.
    await page.goto('/es/menu');
    await expect(page.getByRole('heading', { level: 2, name: 'Bebidas' })).toBeVisible();
    // The popup would have opened by now (FirstVisitPopup waits 1.6s).
    await page.waitForTimeout(2500);
    // The offer itself, not any dialog: the dev server can show its own.
    await expect(page.getByRole('dialog').filter({ hasText: /no, gracias/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Suscríbete/ })).toBeInViewport();
    // A jump link lands its part below the pinned bar, header and links.
    await page.getByRole('navigation', { name: 'Partes del menú' }).getByRole('link', { name: 'Bebidas' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Bebidas' })).toBeInViewport({ ratio: 1 });
  });

  test('on a phone, the jump links stay clear of the header under a two-line newsletter bar', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await new SitePage(page).withPopupDismissed();
    await page.goto('/es/menu');
    const jump = page.getByRole('navigation', { name: 'Partes del menú' });
    await jump.getByRole('link', { name: 'Bebidas' }).click();
    await expect(async () => {
      const header = (await page.locator('header').first().boundingBox())!;
      const links = (await jump.boundingBox())!;
      expect(links.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
    }).toPass({ timeout: 10_000 });
  });

  test('speaks English at /en/menu, and a bare /menu lands in Spanish', async ({ page }) => {
    await new SitePage(page).withPopupDismissed();
    await page.goto('/en/menu');
    await expect(page.getByRole('heading', { level: 2, name: 'Drinks' })).toBeVisible();

    await page.goto('/menu');
    await expect(page).toHaveURL(/\/es\/menu$/);
  });
});
