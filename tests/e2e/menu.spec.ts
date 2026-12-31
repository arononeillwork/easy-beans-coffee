import { expect, test, type Page } from '@playwright/test';
import { priceBookFixture } from './builders/menuBuilder';
import { OrderPage } from './builders/pages';

/**
 * The drink studio at /order.
 *
 * What is on the board is no longer test data — it ships in
 * features/menu/drinks, with its photography under public/media/drinks — so
 * these specs assert on the real menu and mock only what Square is still asked
 * for: the prices. See builders/menuBuilder's priceBookFixture.
 */
async function openStudio(page: Page): Promise<OrderPage> {
  const order = new OrderPage(page);
  await order.withPopupDismissed();
  await order.withPrices(priceBookFixture());
  await order.open();
  return order;
}

test.describe('drink studio', () => {
  test('opens on the cheapest coffee, with its photograph and today’s price', async ({ page }) => {
    const order = await openStudio(page);

    await expect(order.drinkName()).toHaveText('Espresso');
    // The café's own takeaway-cup shot: a made drink is never shown in a mug.
    await expect(order.photo('espresso')).toHaveAttribute(
      'src',
      '/media/drinks/espresso/hot-takeaway.webp',
    );
    await expect(order.price()).toContainText('€2');
  });

  test('changes the price and the cup when you switch hot to iced', async ({ page }) => {
    const order = await openStudio(page);
    await order.railEntry('Latte').click();

    await expect(order.photo('latte')).toHaveAttribute(
      'src',
      '/media/drinks/latte/hot-takeaway.webp',
    );
    await expect(order.price()).toContainText('€4');

    await order.toggle('Con hielo').click();

    await expect(order.photo('latte')).toHaveAttribute(
      'src',
      '/media/drinks/latte/iced-takeaway.webp',
    );
    await expect(order.price()).toContainText('€5');
  });

  test('there is no sit-in option: orders are for collection, in a takeaway cup', async ({ page }) => {
    const order = await openStudio(page);
    await order.railEntry('Latte').click();
    await order.toggle('Con hielo').click();

    // One way to have a latte is left, so the "how you take it" switch is gone.
    await expect(page.getByRole('radiogroup', { name: 'Cómo la tomas' })).toHaveCount(0);
    await expect(page.getByRole('radio', { name: 'Para aquí' })).toHaveCount(0);
    await expect(order.photo('latte')).toHaveAttribute('src', '/media/drinks/latte/iced-takeaway.webp');
  });

  test('shows the açaí granola as standard and gluten free, side by side', async ({ page }) => {
    const order = await openStudio(page);
    await order.menuGroup('Comida').click();
    await order.section('Comida').click();

    await expect(order.drinkName()).toHaveText('Bowl de Açaí');
    const granola = page.getByRole('radiogroup', { name: 'Granola' });
    const standard = granola.getByRole('radio', { name: 'Normal' });
    const glutenFree = granola.getByRole('radio', { name: 'Sin gluten' });
    await expect(standard).toHaveAttribute('aria-checked', 'true');
    // Beside each other: same row on screen.
    const [a, b] = [await standard.boundingBox(), await glutenFree.boundingBox()];
    expect(a && b && Math.abs(a.y - b.y) < 4 && b.x > a.x).toBe(true);

    await glutenFree.click();
    await order.addButton().click();
    await order.openCart();
    await expect(page.getByRole('dialog')).toContainText('Gluten Free Granola');
  });

  test('shows each photo on plain white: no tint, glow or name behind it', async ({ page }) => {
    const order = await openStudio(page);
    await order.section('Especialidades').click();

    const stage = page.locator('[aria-roledescription="carousel"]').first().locator('..');
    // Nothing but the photo inside the stage — no oversized drink name.
    expect((await stage.innerText()).trim()).toBe('');
    // The band behind it is white, not the drink's colour.
    const band = stage.locator('..');
    expect(await band.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
  });

  test('the menu has no allergen table at the bottom', async ({ page }) => {
    await openStudio(page);
    await expect(page.getByRole('heading', { name: 'Alérgenos' })).toHaveCount(0);
  });

  test('changes the vessel without changing the price', async ({ page }) => {
    const order = await openStudio(page);
    await order.railEntry('Latte').click();
    await order.toggle('Con hielo').click();

    await order.toggle('En lata').click();

    await expect(order.photo('latte')).toHaveAttribute(
      'src',
      '/media/drinks/latte/iced-can.webp',
    );
    // A can is the same drink poured differently, so the price does not move.
    await expect(order.price()).toContainText('€5');
  });

  test('a drink with no can shot of its own borrows the latte’s can', async ({ page }) => {
    const order = await openStudio(page);
    await order.railEntry('Flat White').click();
    await expect(order.drinkName()).toHaveText('Flat White');

    await order.toggle('En lata').click();
    await expect(order.photo('flat-white')).toHaveAttribute('src', '/media/drinks/latte/iced-can.webp');
  });

  test('a can is always iced: the can switch ices the drink, and hot takes it out', async ({ page }) => {
    const order = await openStudio(page);
    await order.railEntry('Latte').click();

    await order.toggle('En lata').click();
    await expect(order.toggle('Con hielo')).toHaveAttribute('aria-checked', 'true');
    await expect(order.photo('latte')).toHaveAttribute('src', '/media/drinks/latte/iced-can.webp');

    await order.toggle('Con hielo').click();
    await expect(order.toggle('En lata')).toHaveAttribute('aria-checked', 'false');
    await expect(order.photo('latte')).toHaveAttribute('src', '/media/drinks/latte/hot-takeaway.webp');
  });

  test('turns the cup into the caramel latte when caramel is chosen', async ({ page }) => {
    const order = await openStudio(page);
    await order.railEntry('Latte').click();
    await order.toggle('Con hielo').click();

    await order.optionChip('Sirope', 'Caramel').click();

    // The café shoots a caramel latte as its own drink; picking the syrup shows it.
    await expect(order.drinkName()).toHaveText('Latte de Caramelo');
    await expect(order.photo('latte')).toHaveAttribute(
      'src',
      '/media/drinks/caramel-latte/iced-takeaway.webp',
    );
    // 5,00 € + 0,50 € for the syrup, straight from Square's modifier price.
    await expect(order.price()).toContainText('€5,50');
  });

  test('steps to the next drink with the stage arrows, cheapest first', async ({ page }) => {
    const order = await openStudio(page);

    await expect(order.drinkName()).toHaveText('Espresso');
    // First drink: nothing before it to step back to.
    await expect(order.prevArrow()).toBeDisabled();

    await order.nextArrow().click();

    await expect(order.drinkName()).toHaveText('Cortado');
    await expect(order.prevArrow()).toBeEnabled();
    await order.nextArrow().click();
    await expect(order.drinkName()).toHaveText('Flat White');
    await order.nextArrow().click();
    await expect(order.drinkName()).toHaveText('Latte');
  });

  test('a drink picked before the prices arrive stays picked when they reorder the list', async ({ page }) => {
    const order = new OrderPage(page);
    await order.withPopupDismissed();
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/prices', async (route) => {
      await held;
      await route.fulfill({ json: priceBookFixture() });
    });
    await order.open();
    await page.getByRole('option', { name: /^Latte/ }).click();
    await expect(order.drinkName()).toHaveText('Latte');

    release();

    await expect(order.price()).toContainText('€4');
    await expect(order.drinkName()).toHaveText('Latte');
    await expect(page.getByRole('option').first()).toContainText('Espresso');
  });

  test('lists cold foam as coming soon, not as a choice', async ({ page }) => {
    const order = await openStudio(page);
    await order.railEntry('Latte').click();

    // The rail names it and says when — and offers nothing to press, so it
    // cannot reach an order even though Square still carries the list.
    const foam = page.getByRole('heading', { name: 'Espuma fría' });
    await expect(foam).toBeVisible();
    await expect(foam.locator('..')).toContainText('Muy pronto');
  });

  test('moves between parts of the board', async ({ page }) => {
    const order = await openStudio(page);

    await order.section('Especialidades').click();

    await expect(order.drinkName()).toHaveText('Matcha Latte');
    await expect(order.stagePanel('flat-white')).toHaveCount(0);
  });

  test('shows a purée-flavoured matcha as the drink it becomes', async ({ page }) => {
    const order = await openStudio(page);
    await order.section('Especialidades').click();
    await order.toggle('Con hielo').click();

    await order.optionChip('Puré', 'Fresa').click();

    await expect(order.drinkName()).toHaveText('Matcha con Fresa');
    await expect(order.photo('matcha-latte')).toHaveAttribute(
      'src',
      '/media/drinks/strawberry-matcha/iced-takeaway.webp',
    );
  });

  test('puts a speciality in a can, which means iced', async ({ page }) => {
    const order = await openStudio(page);
    await order.section('Especialidades').click();
    await expect(order.toggle('Con hielo')).not.toBeChecked();

    await order.toggle('En lata').click();

    await expect(order.toggle('Con hielo')).toBeChecked();
    await expect(order.photo('matcha-latte')).toHaveAttribute('src', '/media/drinks/vanilla-matcha/iced-can.webp');
  });

  test('prices smoothies by the vessel, because Square does', async ({ page }) => {
    const order = await openStudio(page);
    await order.section('Batidos').click();
    await order.railEntry('Tropical').click();

    // Sit In and Takeaway are the Square variations here, so there is no
    // temperature switch at all — just the vessel.
    await expect(page.getByRole('radio', { name: 'Caliente' })).toHaveCount(0);
    await expect(order.price()).toContainText('€6,50');
  });

  test('shows the bakery photographed, and stands in for anything not yet', async ({ page }) => {
    const order = await openStudio(page);
    await order.menuGroup('Comida').click();
    await order.section('Bollería').click();

    await expect(order.drinkName()).toHaveText('Croissant');
    await expect(order.photo('croissant')).toHaveAttribute('src', '/media/drinks/croissant/na-sit-in.webp');

    // The cheesecake has no shot yet.
    await order.railEntry('Tarta de Pistacho').click();
    await expect(order.drinkName()).toHaveText('Tarta de Pistacho');
    await expect(order.photo('pistachio-cheesecake')).toHaveCount(0);
    await expect(page.getByText('Foto muy pronto').first()).toBeVisible();
  });

  test('photographs the chia parfait per flavour', async ({ page }) => {
    const order = await openStudio(page);
    await order.menuGroup('Comida').click();
    await order.section('Comida').click();
    await order.railEntry('Parfait de Chía').click();

    await expect(order.photo('chia-fruit-parfait')).toHaveAttribute('src', '/media/drinks/chia-strawberry/na-sit-in.webp');
  });

  test('withholds the price rather than guessing when Square has none', async ({ page }) => {
    const order = new OrderPage(page);
    await order.withPopupDismissed();
    // An empty book is what a page prerendered against an unreachable Square
    // ships with. The board must still be a board.
    await order.withPrices({
      items: [],
      currency: 'EUR',
      fetchedAt: '2026-08-19T08:00:00.000Z',
      day: '2026-08-19',
      stale: true,
    });
    await order.open();

    await expect(order.drinkName()).toHaveText('Flat White');
    await expect(order.photo('flat-white')).toBeVisible();
    await expect(order.price()).toContainText('Pregunta en barra');
  });

  test('puts Iced and the can beside a bigger photo on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const order = await openStudio(page);
    await order.railEntry('Flat White').click();
    await expect(order.drinkName()).toHaveText('Flat White');
    const iced = order.toggle('Con hielo');
    const can = order.toggle('En lata');
    await expect(iced).toHaveCount(1);

    const photo = (await order.photo('flat-white').boundingBox())!;
    const [a, b] = [(await iced.boundingBox())!, (await can.boundingBox())!];
    // One above the other, right of the photo, and together shorter than it.
    expect(b.y).toBeGreaterThan(a.y + a.height);
    expect(a.x).toBeGreaterThanOrEqual(photo.x + photo.width);
    expect(photo.height).toBeGreaterThan(1.8 * (b.y + b.height - a.y));

    await can.click();
    await expect(iced).toHaveAttribute('aria-checked', 'true');
    await expect(order.addButton()).toContainText('4,80');
  });

  test('shows the row of drinks whole above the order bar on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 746 });
    const order = await openStudio(page);

    const tile = (await order.railEntry('Flat White').boundingBox())!;
    const button = (await order.addButton().boundingBox())!;
    // Photo, name and price, with nothing scrolled. The bar starts 7px above its button.
    expect(tile.y + tile.height).toBeLessThanOrEqual(button.y - 7);
    // Slim, and still big enough to tap.
    expect(button.height).toBeGreaterThanOrEqual(44);
  });

  for (const lang of ['es', 'en'] as const) {
    test(`keeps every part of the menu on one line on a phone (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      const order = new OrderPage(page);
      await order.withPopupDismissed();
      await order.withLanguage(lang);
      await order.withPrices(priceBookFixture());
      await order.open();

      const tabs = page.getByRole('tab');
      await expect(tabs).toHaveCount(4);
      const boxes = await Promise.all((await tabs.all()).map((tab) => tab.boundingBox()));
      for (const box of boxes) {
        expect(box!.y).toBe(boxes[0]!.y);
        // Whole on screen: nothing to scroll sideways to find.
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(360);
      }
    });
  }
});
