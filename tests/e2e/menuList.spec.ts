import { expect, test } from '@playwright/test';
import { applyAgentMenu, type AgentMenu, type AgentMenuItem } from '@/features/menu/agentMenu';
import { toPriceBook } from '@/features/menu/priceBook';
import { MenuBuilder, MenuItemBuilder, priceBookFixture } from './builders/menuBuilder';
import { MenuListPage, OrderPage } from './builders/pages';

/**
 * The menu as a list at /order: what the QR code on the receipts opens.
 * Every category and price comes from the same price book as the drink
 * studio, which these specs mock (GET /api/prices: the e2e server leaves
 * Square unconfigured, so the page asks for it). Ordering is the studio at
 * /order/collect, one tap from any line.
 */

async function openList(page: import('@playwright/test').Page, book = priceBookFixture()) {
  const list = new MenuListPage(page);
  await list.withPopupDismissed();
  await list.withPrices(book);
  await list.open();
  return list;
}

test.describe('the menu list', () => {
  test('shows every part of the menu with today’s prices', async ({ page }) => {
    const list = await openList(page);

    await expect(list.heading()).toHaveText('Menú');
    await expect(list.category('Café')).toBeVisible();
    // Hot and iced, side by side under their columns.
    await expect(list.row('Flat White')).toContainText('€3,80');
    await expect(list.row('Flat White')).toContainText('€4,80');
    await expect(list.row('Mocha')).toContainText('Agotado');
    await expect(list.row('Tropical')).toContainText('€6,50');
    for (const name of ['Café', 'Especialidades', 'Bollería', 'Comida']) {
      await expect(list.categoryLink(name)).toBeVisible();
    }
  });

  test('a line of the menu opens the studio on that drink', async ({ page }) => {
    const list = await openList(page);
    await list.row('Matcha Latte').click();

    // The studio takes the drink off the address once it has it.
    await expect(page).toHaveURL(/\/es\/order\/collect$/);
    await expect(new OrderPage(page).drinkName()).toHaveText('Matcha Latte');
  });

  test('the order button opens ordering for collection', async ({ page }) => {
    const list = await openList(page);
    await list.orderButton().click();

    await expect(page).toHaveURL(/\/es\/order\/collect$/);
    await expect(new OrderPage(page).drinkName()).toHaveText('Flat White');
  });

  test('the category bar jumps to a part of the menu, and follows the reading', async ({ page }) => {
    const list = await openList(page);
    await list.categoryLink('Bollería').click();

    await expect(page.getByRole('heading', { name: 'Bollería', level: 2 })).toBeInViewport();
    await expect(list.categoryLink('Bollería')).toHaveAttribute('aria-current', 'true');
    await expect(list.categoryLink('Café')).not.toHaveAttribute('aria-current', 'true');
  });

  test('in English, too', async ({ page }) => {
    const list = new MenuListPage(page);
    await list.withPopupDismissed();
    await list.withLanguage('en');
    await list.withPrices(priceBookFixture());
    await list.open();

    await expect(list.heading()).toHaveText('Menu');
    await expect(list.category('Coffee')).toContainText('Hot');
    await expect(list.category('Coffee')).toContainText('Iced');
    await expect(list.row('Flat White')).toContainText('€3.80');
  });

  test('/menu redirects to the list', async ({ page }) => {
    const list = new MenuListPage(page);
    await list.withPopupDismissed();
    await list.withPrices(priceBookFixture());

    await page.goto('/es/menu');

    await expect(page).toHaveURL(/\/es\/order$/);
    await expect(list.heading()).toHaveText('Menú');
  });
});

test.describe('the menu list on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the category bar sits under the header, and ordering floats once the top is gone', async ({ page }) => {
    const list = await openList(page);
    const float = page.getByTestId('menu-order-float');
    await expect(float).toHaveAttribute('aria-hidden', 'true');

    await list.categoryLink('Comida').click();
    await expect(page.getByRole('heading', { name: 'Comida', level: 2 })).toBeInViewport();

    // Pinned under the banner and header, never behind them.
    const header = await page.locator('body header').boundingBox();
    const bar = await page.getByRole('navigation', { name: 'Partes del menú' }).boundingBox();
    expect(header && bar).toBeTruthy();
    expect(bar!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1);

    // Read rather than clicked: in `next dev` its tools button sits over the
    // bottom of a phone screen and takes the click.
    await expect(float).toHaveAttribute('aria-hidden', 'false');
    await expect(float).toBeInViewport();
    await expect(float).toHaveAttribute('href', '/es/order/collect');
  });
});

const listed = (name: string, more: Partial<AgentMenuItem> = {}): AgentMenuItem => ({
  id: `agent-${name}`,
  name,
  description: null,
  photo_url: null,
  featured: false,
  price: null,
  price_label: null,
  variants: [],
  square_id: null,
  ...more,
});

/** On Square: a latte the agent has taken off, a babyccino and pancakes only the agent knows. */
function agentBook() {
  const square = new MenuBuilder()
    .withCategory('Classics', [
      new MenuItemBuilder('Flat White').withVariation('Hot', 380).withVariation('Iced', 480).build(),
      new MenuItemBuilder('Latte').withVariation('Hot', 400).withVariation('Iced', 500).build(),
      new MenuItemBuilder('Babyccino').withVariation('Hot', 150).build(),
    ])
    .withCategory('Pancakes', [new MenuItemBuilder('Biscoff Pancakes').withVariation('Regular', 750).build()])
    .withCategory('Bakery', [new MenuItemBuilder('Croissant').withVariation('Regular', 270).build()])
    .build();
  const menu: AgentMenu = {
    version: 1,
    business: { id: 1, name: 'Easy Beans Coffee', currency: 'EUR' },
    source: 'square',
    generated_at: '2026-12-06T09:00:00Z',
    sections: [
      { name: 'Pancakes & Crêpes', extras: false, items: [listed('Biscoff Pancakes', { description: 'With Biscoff and crunch.' })] },
      { name: 'Classics', extras: false, items: [listed('Flat White'), listed('Babyccino')] },
      { name: 'Bakery', extras: false, items: [listed('Croissant')] },
    ],
  };
  return applyAgentMenu(toPriceBook(square, '2026-12-06'), menu).book;
}

test.describe('the menu list following the Business Agent', () => {
  test('its categories, in its order, with only what it lists', async ({ page }) => {
    const list = await openList(page, agentBook());

    const titles = page.locator('main').getByRole('heading', { level: 2 });
    await expect(titles).toHaveText(['Tortitas y crepes', 'Clásicos', 'Bollería']);
    await expect(list.row('Biscoff Pancakes')).toContainText('With Biscoff and crunch.');
    await expect(list.row('Biscoff Pancakes')).toContainText('€7,50');
    await expect(list.row('Babyccino')).toContainText('€1,50');
    // On Square, off the agent's menu.
    await expect(list.row('Latte')).toHaveCount(0);
  });
});
