/**
 * Saves the menu booklet (/menu-booklet) as print-ready PDFs, one per language,
 * to take to a print shop: A5 pages with 3 mm bleed, colours exact, in reading
 * order (the shop imposes them onto folded A4 sheets).
 *
 *   npm run booklet:pdf                      # from the dev server on :3000
 *   npm run booklet:pdf -- http://localhost:3212
 *   npm run booklet:pdf -- https://easybeanscoffee.com --trim   # A5 without bleed
 *
 * Add --prices to print prices (off by default: printed prices go stale).
 * The PDFs land in print/ (git-ignored).
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith('--')) ?? 'http://localhost:3000').replace(/\/$/, '');
const bleed = !args.includes('--trim');
const prices = args.includes('--prices');

/**
 * Run in the page as a string: tsx would wrap a function's inner helpers in
 * its own `__name`, which the browser has never heard of.
 */
const SETTLE_PHOTOS = `(async () => {
  const settle = (imgs) => Promise.all(imgs.map((img) => img.complete ? null : new Promise((done) => {
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  })));
  await document.fonts.ready;
  await settle([...document.images]);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const failed = [...document.images].filter((img) => img.naturalWidth === 0);
    if (failed.length === 0) break;
    await new Promise((r) => setTimeout(r, 3000));
    for (const img of failed) { const src = img.src; img.src = ''; img.src = src; }
    await settle(failed);
  }
  return [...document.images].filter((img) => img.naturalWidth === 0).map((img) => img.alt);
})()`;

async function main() {
  const outDir = resolve('print');
  mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  try {
    for (const lang of ['en', 'es'] as const) {
      const params = new URLSearchParams({ lang });
      if (bleed) params.set('bleed', '1');
      if (prices) params.set('prices', '1');
      const url = `${base}/menu-booklet?${params}`;

      const page = await browser.newPage();
      const response = await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: 120_000,
      });
      if (!response?.ok()) throw new Error(`${url} answered ${response?.status()}`);
      // Every photo decoded before the PDF is cut, or a slow one prints blank. A
      // photo the image optimizer is resizing for the first time can time out,
      // so a failed one is asked for again, a few times.
      const broken = (await page.evaluate(SETTLE_PHOTOS)) as string[];
      if (broken.length) console.warn(`  ${lang}: photos that did not load: ${broken.join(', ')}`);

      const file = resolve(outDir, `easy-beans-menu-booklet-${lang}${bleed ? '-bleed' : ''}.pdf`);
      await page.pdf({
        path: file,
        preferCSSPageSize: true,
        printBackground: true,
      });
      const pages = await page.locator('.page').count();
      console.log(`${lang}: ${pages} pages → ${file}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
