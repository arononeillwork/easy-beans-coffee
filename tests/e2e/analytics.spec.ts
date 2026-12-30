import { expect, test, type Page } from '@playwright/test';
import { testMenuWithShop } from './builders/menuBuilder';
import { ShopPage, SitePage } from './builders/pages';

/**
 * Google Analytics on the site: asked first, then pages, what's pressed, and
 * sales. The measurement ID and Google's script are answered here, so nothing
 * is ever sent to Google.
 */

type Sent = { name: string; params: Record<string, unknown> };

async function withAnalytics(page: Page): Promise<string[]> {
  const loaded: string[] = [];
  await page.route('**/api/analytics', (route) => route.fulfill({ json: { version: 1, measurement_id: 'G-E2ETEST001' } }));
  await page.route('https://www.googletagmanager.com/**', (route) => {
    loaded.push(route.request().url());
    return route.fulfill({ contentType: 'text/javascript', body: '' });
  });
  return loaded;
}
/** The events handed to Google so far. */
const sent = (page: Page): Promise<Sent[]> =>
  page.evaluate(() => (window.dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>)).filter((a) => a[0] === 'event').map((a) => ({ name: a[1] as string, params: a[2] as Record<string, unknown> })));
const names = async (page: Page) => (await sent(page)).map((e) => e.name);
const allow = (page: Page) => page.addInitScript(() => localStorage.setItem('ebc:analytics-consent', JSON.stringify({ answer: 'yes', at: Date.now() })));

test('nothing loads until they accept; then the link that brought them, pages and clicks are counted', async ({ page }) => {
  const loaded = await withAnalytics(page);
  await new SitePage(page).withPopupDismissed();
  await page.goto('/en/about?utm_source=instagram&utm_medium=story&utm_campaign=club&fbclid=secret');
  const banner = page.getByTestId('cookie-banner');
  await expect(banner).toBeVisible();
  expect(loaded).toEqual([]);
  expect(await sent(page)).toEqual([]);

  await banner.getByRole('button', { name: 'Accept' }).click();
  await expect(banner).toHaveCount(0);
  await expect.poll(() => loaded.length).toBe(1);
  expect((await sent(page))[0]).toMatchObject({ name: 'page_view', params: { page_location: expect.stringMatching(/\/en\/about\?utm_source=instagram&utm_medium=story&utm_campaign=club$/) } });

  await page.locator('footer').getByRole('link', { name: 'Cookies' }).click();
  await expect(page).toHaveURL(/\/en\/cookies$/);
  await expect.poll(async () => (await sent(page)).filter((e) => e.name === 'page_view').length).toBe(2);
  const events = await sent(page);
  expect(events.find((e) => e.name === 'select_content')?.params).toMatchObject({ content_type: 'link', content_id: 'Cookies' });
  expect(events.at(-1)?.params.page_location).toMatch(/\/en\/cookies$/);

  // Changed their mind: nothing more is sent.
  await page.getByRole('button', { name: 'Change my answer' }).click();
  await banner.getByRole('button', { name: 'Decline' }).click();
  const before = (await sent(page)).length;
  await page.locator('footer').getByRole('link', { name: 'Menu' }).click();
  await expect(page).toHaveURL(/\/en\/menu$/);
  expect((await sent(page)).length).toBe(before);
});

test('declining is remembered, and Google is never loaded', async ({ page }) => {
  const loaded = await withAnalytics(page);
  await new SitePage(page).withPopupDismissed();
  await page.goto('/es/about');
  await page.getByTestId('cookie-banner').getByRole('button', { name: 'Rechazar' }).click();
  await page.reload();
  await expect(page.locator('footer')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.getByTestId('cookie-banner')).toHaveCount(0);
  expect(loaded).toEqual([]);
});

test('with no Google Analytics connected there’s no question', async ({ page }) => {
  await new SitePage(page).withPopupDismissed();
  const answered = page.waitForResponse('**/api/analytics');
  await page.goto('/en/about');
  expect(await (await answered).json()).toEqual({ version: 1, measurement_id: null });
  await expect(page.getByTestId('cookie-banner')).toHaveCount(0);
});

test('the subscribe popup waits for the cookie answer', async ({ page }) => {
  await withAnalytics(page);
  await page.goto('/en/about');
  await expect(page.getByTestId('cookie-banner')).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByTestId('cookie-banner').getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('an order paid on Square is one sale, with what was in the basket and no private link', async ({ page }) => {
  await withAnalytics(page);
  await allow(page);
  await new SitePage(page).withPopupDismissed();
  const token = '0123456789abcdef0123456789abcdef';
  await page.addInitScript(() => {
    if (sessionStorage.getItem('once')) return;
    sessionStorage.setItem('once', '1');
    const items = [{ item_id: 'I1', item_name: 'Flat white', price: 3.2, quantity: 2 }];
    localStorage.setItem('ebc:analytics-checkout', JSON.stringify({ kind: 'order', items, currency: 'EUR', id: 'x', at: Date.now() }));
  });
  await page.route('**/api/orders/*/status', (route) =>
    route.fulfill({ json: { status: 'confirmed', orderNumber: 'ABC123', customerName: 'Ana', totalCents: 640, currency: 'EUR', estimatedPickupAt: null, updatedAt: new Date().toISOString() } }),
  );
  await page.goto(`/en/order/confirmation?token=${token}`);
  await expect.poll(() => names(page)).toContain('purchase');
  const events = await sent(page);
  expect(events.find((e) => e.name === 'purchase')?.params).toMatchObject({ transaction_id: 'ABC123', value: 6.4, currency: 'EUR', items: [{ item_name: 'Flat white', quantity: 2 }] });
  expect(JSON.stringify(events)).not.toContain(token);
  expect(JSON.stringify(events)).not.toContain('Ana');

  await page.reload();
  await expect.poll(() => names(page)).toContain('page_view');
  await expect(page.getByText('ABC123')).toBeVisible();
  expect(await names(page)).not.toContain('purchase');
});

test('a product added to the basket is counted, with its price', async ({ page }) => {
  await withAnalytics(page);
  await allow(page);
  const shop = new ShopPage(page);
  await shop.withPopupDismissed();
  await shop.withLanguage('en');
  await shop.withMenu(testMenuWithShop());
  await shop.open('gift-sets');
  await shop.addToCartButtons().first().click();
  await expect.poll(() => names(page)).toContain('add_to_cart');
  const added = (await sent(page)).find((e) => e.name === 'add_to_cart')!.params as { value: number; currency: string; items: { price: number; quantity: number }[] };
  expect(added.currency).toBe('EUR');
  expect(added.value).toBeGreaterThan(0);
  expect(added.items).toMatchObject([{ price: added.value, quantity: 1 }]);
});
