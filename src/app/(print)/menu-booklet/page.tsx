/**
 * The menu as a printed booklet (easybeanscoffee.com/menu-booklet).
 *
 * The same food and drinks the website shows, in the same words and photos:
 * what the Business Agent lists, described by features/menu/drinks.ts,
 * photographed from Square (else the site's own cut-outs). Nothing here is a
 * second copy of the menu, so a change in the agent or Square reaches the next
 * print run by itself.
 *
 * A5 pages, in reading order, padded to a multiple of four so a print shop can
 * fold A4 sheets into a stapled booklet. `?bleed=1` adds the 3 mm bleed print
 * shops ask for; `npm run booklet:pdf` saves both languages as print-ready PDFs.
 *
 * Prices are left off unless `?prices=1`: a printed booklet outlives a price
 * change, and Square stays the only place a price is kept.
 */
import type { Metadata } from 'next';
import { getPriceBookOrEmpty } from '@/server/square/priceCache';
import { boardDrinks } from '@/features/menu/agentMenu';
import { initialChoice, variationFor } from '@/features/menu/compose';
import { DRINK_ART_BASE, isSceneFrame, vesselArt } from '@/features/menu/drinkArt';
import { SECTIONS } from '@/features/menu/drinks';
import { isMenuPhotoHost, livePhoto, photoFor } from '@/features/menu/livePhoto';
import { indexPriceBook, lowestCents, type PricedItem } from '@/features/menu/priceBook';
import type { Drink, DrinkChoice, Lang, Section } from '@/features/menu/types';
import { normalizeName } from '@/features/shop/retail';
import { brand } from '@/theme/brand';
import { PrintBar } from './PrintBar';

export const metadata: Metadata = { title: 'Menu booklet · Easy Beans Coffee' };

/** Food and drinks; coffee bags are the shop's, not the menu's. */
const BOOKLET_SECTIONS: Section[] = ['coffee', 'speciality', 'smoothies', 'cold', 'bakery', 'food'];

/** Photos are asked for at a width that prints sharp at the size they're shown (~75 mm at 300 dpi). */
const PRINT_WIDTH = 1200;

const ADDRESS = 'C. Pizarro 8 · 29670 San Pedro de Alcántara';
const WEBSITE = 'easybeanscoffee.com';
const INSTAGRAM = '@easy.beans.coffee';

const COPY = {
  en: {
    menu: 'Menu',
    tagline: 'Speciality coffee, smoothies & bakery',
    inside: 'Inside',
    hot: 'Hot',
    iced: 'Iced',
    from: 'from',
    flavours: 'Also as',
    options: 'Make it yours',
    soon: 'Photo soon',
    thanks: 'See you at the counter',
    order: 'Order ahead at',
  },
  es: {
    menu: 'Carta',
    tagline: 'Café de especialidad, batidos y bollería',
    inside: 'Dentro',
    hot: 'Caliente',
    iced: 'Con hielo',
    from: 'desde',
    flavours: 'También como',
    options: 'A tu gusto',
    soon: 'Foto pronto',
    thanks: 'Nos vemos en la barra',
    order: 'Pide con antelación en',
  },
} as const;

interface Entry {
  drink: Drink;
  item: PricedItem | undefined;
  photo: string | null;
}

type Page =
  | { kind: 'cover' }
  | { kind: 'contents' }
  | { kind: 'items'; section: Section; first: boolean; entries: Entry[] }
  | { kind: 'plate'; entry: Entry }
  | { kind: 'back' };

export default async function MenuBookletPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang: Lang = params.lang === 'es' ? 'es' : 'en';
  const bleed = params.bleed === '1';
  const showPrices = params.prices === '1';
  const t = COPY[lang];

  const book = await getPriceBookOrEmpty();
  const prices = indexPriceBook(book);
  const entries: Entry[] = boardDrinks(book)
    .filter((drink) => BOOKLET_SECTIONS.includes(drink.section))
    .map((drink) => {
      const item = prices.get(normalizeName(drink.square));
      return { drink, item, photo: printPhoto(drink, item, initialChoice(drink, item)) };
    });

  const sections = BOOKLET_SECTIONS.map((id) => ({
    meta: SECTIONS.find((s) => s.id === id)!,
    entries: entries.filter((e) => e.drink.section === id),
  })).filter((s) => s.entries.length > 0);

  // Two items to a page; a section's first page carries its title.
  const pages: Page[] = [{ kind: 'cover' }, { kind: 'contents' }];
  for (const { meta, entries: list } of sections) {
    for (let i = 0; i < list.length; i += 2) {
      pages.push({ kind: 'items', section: meta.id, first: i === 0, entries: list.slice(i, i + 2) });
    }
  }
  // A folded booklet has pages in fours. Fill the gap before the back cover
  // with full-page photos of the speciality drinks, then anything photographed.
  const plates = [...entries]
    .filter((e) => e.photo)
    .sort((a, b) => Number(b.drink.section === 'speciality') - Number(a.drink.section === 'speciality'));
  for (let n = 0; (pages.length + 1) % 4 !== 0 && plates.length > 0; n += 1) {
    pages.push({ kind: 'plate', entry: plates[n % plates.length] });
  }
  pages.push({ kind: 'back' });

  const money = new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-IE', {
    style: 'currency',
    currency: book.currency || 'EUR',
  });
  const priceOf = (item: PricedItem | undefined): string | null => {
    const cents = lowestCents(item);
    if (cents === undefined) return null;
    const several = new Set(item!.variations.map((v) => v.cents)).size > 1;
    return `${several ? `${t.from} ` : ''}${money.format(cents / 100)}`;
  };

  return (
    <>
      <style>{css(bleed)}</style>
      <PrintBar lang={lang} bleed={bleed} prices={showPrices} pages={pages.length} />
      <main className="sheets">
        {pages.map((page, index) => {
          const folio = page.kind === 'cover' || page.kind === 'back' ? null : index + 1;
          switch (page.kind) {
            case 'cover':
              return (
                <section key={index} className="page cover">
                  <div className="safe">
                    <img className="cover-logo" src="/logo.png" alt="Easy Beans Coffee" />
                    <h1 className="cover-title">{t.menu}</h1>
                    <p className="cover-tagline">{t.tagline}</p>
                    <CoverPhotos entries={plates.slice(0, 3)} lang={lang} />
                    <p className="cover-foot">San Pedro de Alcántara · Marbella</p>
                  </div>
                </section>
              );
            case 'contents':
              return (
                <section key={index} className="page contents">
                  <div className="safe">
                    <p className="eyebrow">{t.inside}</p>
                    <ol className="contents-list">
                      {sections.map(({ meta }) => {
                        const at = pages.findIndex((p) => p.kind === 'items' && p.section === meta.id && p.first) + 1;
                        return (
                          <li key={meta.id}>
                            <span className="contents-name">{meta.label[lang]}</span>
                            <span className="contents-blurb">{meta.blurb[lang]}</span>
                            <span className="contents-page">{at}</span>
                          </li>
                        );
                      })}
                    </ol>
                    <Folio n={folio} />
                  </div>
                </section>
              );
            case 'items': {
              const meta = SECTIONS.find((s) => s.id === page.section)!;
              return (
                <section key={index} className={`page items${page.entries.length === 1 ? ' single' : ''}`}>
                  <div className="safe">
                    {page.first ? (
                      <header className="section-head">
                        <h2>{meta.label[lang]}</h2>
                        <p>{meta.blurb[lang]}</p>
                      </header>
                    ) : (
                      <p className="running-head">{meta.label[lang]}</p>
                    )}
                    <div className="slots">
                      {page.entries.map((entry, i) => (
                        <ItemCard
                          key={entry.drink.id}
                          entry={entry}
                          lang={lang}
                          flip={i % 2 === 1}
                          price={showPrices ? priceOf(entry.item) : null}
                        />
                      ))}
                    </div>
                    <Folio n={folio} />
                  </div>
                </section>
              );
            }
            case 'plate':
              return (
                <section key={index} className="page plate">
                  <div className="safe">
                    <Photo entry={page.entry} lang={lang} className="plate-photo" />
                    <p className="plate-name">{page.entry.drink.name[lang]}</p>
                    <p className="plate-tagline">{page.entry.drink.tagline[lang]}</p>
                    <Folio n={folio} />
                  </div>
                </section>
              );
            case 'back':
              return (
                <section key={index} className="page back">
                  <div className="safe">
                    <img className="back-logo" src="/logo.png" alt="Easy Beans Coffee" />
                    <p className="back-thanks">{t.thanks}</p>
                    <p className="back-line">{ADDRESS}</p>
                    <p className="back-line">
                      {t.order} <strong>{WEBSITE}</strong>
                    </p>
                    <p className="back-line">{INSTAGRAM}</p>
                  </div>
                </section>
              );
          }
        })}
      </main>
    </>
  );
}

/**
 * The website's photo for the item, at print size. A photo the agent keeps on
 * its own media host rather than Square's is not one the site's resizer will
 * take (/api/menu/photo), so the booklet asks for it as it is.
 */
function printPhoto(drink: Drink, item: PricedItem | undefined, choice: DrinkChoice): string | null {
  // A made drink is printed in its takeaway cup, like on the website.
  const vessel = vesselArt(drink, choice);
  if (vessel) return vessel;
  const live = livePhoto(item, item ? variationFor(drink, item, choice) : undefined);
  if (live) {
    try {
      if (!isMenuPhotoHost(new URL(live))) return live;
    } catch {
      // Not an address at all: let photoFor fall back to the site's own art.
    }
  }
  return photoFor(drink, item, choice, PRINT_WIDTH);
}

function Folio({ n }: { n: number | null }) {
  return n === null ? null : <span className="folio">{n}</span>;
}

function Photo({ entry, lang, className }: { entry: Entry; lang: Lang; className: string }) {
  const { photo, drink } = entry;
  if (!photo) {
    return (
      <div className={`${className} photo-soon`}>
        <span>{COPY[lang].soon}</span>
      </div>
    );
  }
  // Square's photos and the café-table shots are whole photographs: they fill
  // their frame. The studio cut-outs sit on white and are shown whole.
  const whole = !photo.startsWith(DRINK_ART_BASE) || isSceneFrame(photo);
  return (
    <div className={`${className} ${whole ? 'photo-fill' : 'photo-cutout'}`}>
      <img src={photo} alt={drink.name[lang]} />
    </div>
  );
}

function CoverPhotos({ entries, lang }: { entries: Entry[]; lang: Lang }) {
  if (entries.length === 0) return <div className="cover-photos" />;
  return (
    <div className="cover-photos">
      {entries.map((entry) => (
        <Photo key={entry.drink.id} entry={entry} lang={lang} className="cover-photo" />
      ))}
    </div>
  );
}

function ItemCard({ entry, lang, flip, price }: { entry: Entry; lang: Lang; flip: boolean; price: string | null }) {
  const t = COPY[lang];
  const { drink } = entry;
  const temps =
    drink.variations.by === 'temp'
      ? [drink.variations.hot && t.hot, drink.variations.iced && t.iced].filter(Boolean)
      : [];
  const picks = drink.variations.by === 'pick' ? drink.variations.picks.map((p) => p.name[lang]) : [];
  const flavours = [...new Set((drink.flavours ?? []).map((f) => f.name?.[lang]).filter(Boolean))];
  const options = drink.options.filter((o) => !o.comingSoon).map((o) => o.label[lang]);

  return (
    <article className={`card${flip ? ' flip' : ''}`}>
      <Photo entry={entry} lang={lang} className="card-photo" />
      <div className="card-text">
        <p className="card-tagline">{drink.tagline[lang]}</p>
        <h3 className="card-name">{drink.name[lang]}</h3>
        <p className="card-description">{drink.description[lang]}</p>
        {(temps.length > 0 || picks.length > 0) && (
          <ul className="chips">
            {[...temps, ...picks].map((label) => (
              <li key={label as string}>{label}</li>
            ))}
          </ul>
        )}
        {flavours.length > 0 && (
          <p className="card-note">
            <span>{t.flavours}</span> {flavours.join(' · ')}
          </p>
        )}
        {options.length > 0 && (
          <p className="card-note">
            <span>{t.options}</span> {options.join(' · ')}
          </p>
        )}
        {price && <p className="card-price">{price}</p>}
      </div>
    </article>
  );
}

/**
 * The sheet sizes live in CSS so the browser's own print dialog gets them
 * right: A5, plus 3 mm all round when printing for a print shop. Everything
 * readable stays 12 mm inside the trim.
 */
function css(bleed: boolean): string {
  const b = bleed ? 3 : 0;
  const w = 148 + 2 * b;
  const h = 210 + 2 * b;
  const pad = b + 12;
  return `
@page { size: ${w}mm ${h}mm; margin: 0; }
:root { --w: ${w}mm; --h: ${h}mm; --pad: ${pad}mm; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.sheets { display: flex; flex-direction: column; align-items: center; gap: 10mm; padding: 22mm 0 16mm; }
.page { width: var(--w); height: var(--h); position: relative; overflow: hidden; background: ${brand.cream};
  box-shadow: 0 2px 14px rgba(26,26,26,.14); break-after: page; page-break-after: always; }
.page:last-child { break-after: auto; page-break-after: auto; }
.safe { position: absolute; inset: var(--pad); display: flex; flex-direction: column; }
h1, h2, h3, .eyebrow, .contents-name, .plate-name, .back-thanks, .running-head, .folio, .cover-title {
  font-family: var(--font-poppins), sans-serif; font-weight: 600; margin: 0; }
p { margin: 0; }
img { display: block; }

/* Cover */
.cover { background: ${brand.rosePink}; }
.cover .safe { align-items: center; text-align: center; }
.cover-logo { width: 34mm; height: auto; margin-top: 4mm; }
.cover-title { font-size: 46pt; line-height: 1; margin-top: 10mm; letter-spacing: -0.01em; }
.cover-tagline { font-size: 11pt; margin-top: 3mm; }
.cover-photos { flex: 1; width: 100%; display: flex; gap: 3mm; align-items: center; margin: 9mm 0 6mm; }
.cover-photo { flex: 1; height: 72mm; border-radius: 4mm; overflow: hidden; background: ${brand.white}; }
.cover-foot { font-size: 9pt; letter-spacing: .14em; text-transform: uppercase; }

/* Contents */
.eyebrow { font-size: 10pt; letter-spacing: .16em; text-transform: uppercase; color: ${brand.rosePinkDeep}; }
.contents-list { list-style: none; padding: 0; margin: 12mm 0 0; display: flex; flex-direction: column; gap: 7mm; }
.contents-list li { display: grid; grid-template-columns: 1fr auto; column-gap: 4mm; border-bottom: 0.3mm solid ${brand.ink12}; padding-bottom: 4mm; }
.contents-name { font-size: 17pt; }
.contents-blurb { grid-column: 1; font-size: 9.5pt; color: ${brand.ink70}; margin-top: 1mm; }
.contents-page { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-size: 12pt; color: ${brand.rosePinkDeep}; font-weight: 600; }

/* Item pages */
.section-head { border-bottom: 0.6mm solid ${brand.rosePink}; padding-bottom: 3mm; margin-bottom: 5mm; }
.section-head h2 { font-size: 22pt; line-height: 1.1; }
.section-head p { font-size: 9.5pt; color: ${brand.ink70}; margin-top: 1mm; }
.running-head { font-size: 8pt; letter-spacing: .16em; text-transform: uppercase; color: ${brand.rosePinkDeep}; margin-bottom: 4mm; }
.slots { flex: 1; display: grid; grid-template-rows: 1fr 1fr; gap: 6mm; min-height: 0; }
.card { display: grid; grid-template-columns: 54% 1fr; gap: 5mm; min-height: 0; }
.card.flip { grid-template-columns: 1fr 54%; }
.card.flip .card-photo { order: 2; }
.card-photo { border-radius: 4mm; overflow: hidden; background: ${brand.white}; min-height: 0; }
.card-text { display: flex; flex-direction: column; justify-content: center; min-width: 0; }
.card-tagline { font-size: 7.5pt; letter-spacing: .12em; text-transform: uppercase; color: ${brand.rosePinkDeep}; font-weight: 600; }
.card-name { font-size: 15pt; line-height: 1.15; margin-top: 1.5mm; }
.card-description { font-size: 8.5pt; line-height: 1.45; color: ${brand.ink70}; margin-top: 2.5mm; }
.chips { list-style: none; padding: 0; margin: 3mm 0 0; display: flex; flex-wrap: wrap; gap: 1.5mm; }
.chips li { font-size: 7pt; font-weight: 600; padding: 0.8mm 2.4mm; border-radius: 10mm; background: ${brand.rosePinkTint}; color: ${brand.rosePinkDeep}; }
.card-note { font-size: 7.5pt; line-height: 1.4; color: ${brand.ink70}; margin-top: 2.5mm; }
.card-note span { display: block; font-weight: 600; color: ${brand.ink}; }
.card-price { font-family: var(--font-poppins), sans-serif; font-weight: 600; font-size: 11pt; margin-top: 3mm; }

/* A section's last item, alone on its page, gets the whole page. */
.single .slots { grid-template-rows: 1fr; }
.single .card { grid-template-columns: 1fr; grid-template-rows: 1fr auto; gap: 5mm; }
.single .card-text { text-align: center; align-items: center; padding: 0 6mm; }
.single .card-name { font-size: 19pt; }
.single .card-description { font-size: 9.5pt; }

/* Photos */
.photo-fill img { width: 100%; height: 100%; object-fit: cover; }
.photo-cutout { display: flex; align-items: center; justify-content: center; }
.photo-cutout img { width: 100%; height: 100%; object-fit: contain; }
.photo-soon { display: flex; align-items: center; justify-content: center; background: ${brand.rosePinkTint}; }
.photo-soon span { font-size: 8pt; letter-spacing: .14em; text-transform: uppercase; color: ${brand.rosePinkDeep}; }

/* Photo plates */
.plate { background: ${brand.roseWash}; }
.plate .safe { align-items: center; text-align: center; }
.plate-photo { width: 100%; flex: 1; border-radius: 5mm; overflow: hidden; background: ${brand.white}; min-height: 0; }
.plate-name { font-size: 20pt; margin-top: 6mm; }
.plate-tagline { font-size: 10pt; color: ${brand.ink70}; margin-top: 1mm; margin-bottom: 4mm; }

/* Back cover */
.back { background: ${brand.rosePink}; }
.back .safe { align-items: center; justify-content: center; text-align: center; gap: 2.5mm; }
.back-logo { width: 40mm; height: auto; margin-bottom: 6mm; }
.back-thanks { font-size: 18pt; margin-bottom: 4mm; }
.back-line { font-size: 10pt; }

.folio { position: absolute; bottom: -7mm; left: 0; right: 0; text-align: center; font-size: 8pt; color: ${brand.ink45}; }

@media print {
  body { background: none !important; }
  .print-bar { display: none !important; }
  .sheets { display: block; padding: 0; }
  .page { box-shadow: none; margin: 0; }
}
`;
}
