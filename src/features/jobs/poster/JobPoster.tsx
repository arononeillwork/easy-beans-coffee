import qrcode from 'qrcode-generator';
import type { CSSProperties, ReactNode } from 'react';
import { brand } from '@/theme/brand';
import { jobsCopy } from '../copy';
import { contractWords, type AgentJob } from '../agentJobs';

/**
 * The window posters for a job (or for "we're hiring" in general), in three
 * designs, printed at A4 or A3 from /jobs/<id>/poster. Every one carries a
 * code to scan that opens the job's page here, where every way to apply is,
 * and says the other ways too (email, Instagram, WhatsApp, the counter), so
 * anyone can apply however suits them.
 *
 * Drawn in poster units (`u`): 1u is 1 mm on A4 and √2 mm on A3, so a design
 * is laid out once and prints the same at either size.
 */

export const DESIGNS = ['rosa', 'crema', 'matcha'] as const;
export type Design = (typeof DESIGNS)[number];
export const LANG_MODES = ['both', 'es', 'en'] as const;
export type LangMode = (typeof LANG_MODES)[number];
export const SIZES = ['a4', 'a3'] as const;
export type Size = (typeof SIZES)[number];

export interface PosterProps {
  design: Design;
  langs: LangMode;
  size: Size;
  /** The job; null: a general "we're hiring" poster (its title from `title`). */
  job: Pick<AgentJob, 'title' | 'contract' | 'hours_per_week' | 'pay'> | null;
  /** For the general poster: what's wanted ("Baristas"). */
  title?: string | null;
  /** Where the code goes. */
  qrUrl: string;
  /** Printed under the code, short: "easybeans.es/jobs". */
  shortUrl: string;
  contact: { email: string | null; instagram: string | null; whatsapp: string | null };
}

const u = (n: number) => `calc(var(--u) * ${n})`;

/** The code as an SVG: ink on white, crisp at any size. */
function QrCode({ url, size, dark = brand.ink }: { url: string; size: number; dark?: string }) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  let path = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
  return (
    <svg data-testid="poster-qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} style={{ width: u(size), height: u(size), display: 'block', background: '#fff' }}
      shapeRendering="crispEdges" role="img" aria-label={url}>
      <path d={path} fill={dark} />
    </svg>
  );
}

/** What the poster says, in the languages chosen: the first big, the second under it. */
function words(langs: LangMode) {
  const es = jobsCopy('es').poster;
  const en = jobsCopy('en').poster;
  const pick = <K extends keyof typeof es>(k: K) =>
    langs === 'es' ? { main: es[k], sub: null } : langs === 'en' ? { main: en[k], sub: null } : { main: es[k], sub: en[k] };
  return { hiring: pick('hiring'), tagline: pick('tagline'), scan: pick('scan'), counter: pick('counter'), tear: pick('tear') };
}

function facts(job: PosterProps['job'], langs: LangMode) {
  if (!job) return [];
  const lang = langs === 'en' ? 'en' : 'es';
  const contract = langs === 'both' ? `${contractWords(job.contract, 'es')} · ${contractWords(job.contract, 'en')}` : contractWords(job.contract, lang);
  const hours = job.hours_per_week ? (langs === 'en' ? `${job.hours_per_week} h a week` : `${job.hours_per_week} h/semana`) : null
  return [contract, hours, job.pay]
    .filter((x): x is string => !!x);
}

/** The ways to apply besides scanning, one a line, each with its mark. */
function Ways({ contact, color, size = 4.6 }: { contact: PosterProps['contact']; color: string; size?: number }) {
  const line = (mark: ReactNode, text: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: u(2), fontSize: u(size), lineHeight: 1.25, color }}>
      <span style={{ width: u(size * 1.3), display: 'inline-flex', justifyContent: 'center' }}>{mark}</span>
      <span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{text}</span>
    </div>
  );
  const icon = (d: string) => (
    <svg viewBox="0 0 24 24" style={{ width: u(size * 1.15), height: u(size * 1.15), fill: color }} aria-hidden><path d={d} /></svg>
  );
  return (
    <div style={{ display: 'grid', gap: u(1.6) }}>
      {contact.email && line(icon('M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5z'), contact.email)}
      {contact.instagram && line(icon('M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8A3.6 3.6 0 0 0 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6A3.6 3.6 0 0 0 16.4 4zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'), `@${contact.instagram}`)}
      {contact.whatsapp && line(icon('M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.8-1.1-4.6-4-4.8-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.1.1.7-.1 1.2z'), contact.whatsapp)}
    </div>
  );
}

const Logo = ({ size, ring }: { size: number; ring?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/logo.png" alt="Easy Beans Coffee" style={{ width: u(size), height: u(size), objectFit: 'contain', borderRadius: '50%', background: ring ?? 'transparent', padding: ring ? u(size * 0.08) : 0 }} />
);

const titleSize = (title: string, big: number) => (title.length > 22 ? big * 0.6 : title.length > 14 ? big * 0.78 : big);

/** Rosa: the brand's pink, full bleed, a shout of a headline, the code on a cream card. */
function Rosa(p: PosterProps & { title: string }) {
  const w = words(p.langs);
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.rosePink, padding: u(16), display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Logo size={30} ring={brand.cream} />
        <div style={{ fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(4.4), letterSpacing: '0.18em', textTransform: 'uppercase', textAlign: 'right' }}>
          Easy Beans Coffee<br /><span style={{ fontWeight: 500, letterSpacing: '0.12em', fontSize: u(3.6) }}>San Pedro de Alcántara</span>
        </div>
      </div>
      <div style={{ marginTop: u(16), fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(23), lineHeight: 0.95, letterSpacing: '-0.02em', textTransform: 'uppercase' }}>
        {w.hiring.main}
      </div>
      {w.hiring.sub && <div style={{ fontFamily: 'var(--font-poppins)', fontWeight: 500, fontSize: u(9), marginTop: u(3), textTransform: 'uppercase', color: brand.rosePinkDeep }}>{w.hiring.sub}</div>}
      <div style={{ marginTop: u(12), display: 'inline-flex', alignSelf: 'flex-start', background: brand.white, borderRadius: u(40), padding: `${u(4)} ${u(9)}`,
        fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(titleSize(p.title, 15)), lineHeight: 1.05 }}>
        {p.title}
      </div>
      {facts(p.job, p.langs).length > 0 && (
        <div style={{ marginTop: u(6), fontSize: u(6), fontWeight: 600 }}>{facts(p.job, p.langs).join('  ·  ')}</div>
      )}
      <div style={{ marginTop: u(6), fontSize: u(6.2), lineHeight: 1.3, maxWidth: u(150) }}>
        {w.tagline.main}{w.tagline.sub && <><br /><span style={{ color: brand.rosePinkDeep }}>{w.tagline.sub}</span></>}
      </div>
      <div style={{ marginTop: 'auto', background: brand.cream, borderRadius: u(10), padding: u(8), display: 'flex', gap: u(8), alignItems: 'center' }}>
        <div style={{ display: 'grid', justifyItems: 'center', gap: u(2) }}>
          <QrCode url={p.qrUrl} size={50} />
          <div style={{ fontSize: u(3.6), fontWeight: 600, letterSpacing: '0.02em' }}>{p.shortUrl}</div>
        </div>
        <div style={{ display: 'grid', gap: u(4), minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(8), lineHeight: 1.05 }}>
            {w.scan.main}{w.scan.sub && <div style={{ fontSize: u(5), fontWeight: 500, color: brand.rosePinkDeep }}>{w.scan.sub}</div>}
          </div>
          <Ways contact={p.contact} color={brand.ink} />
          <div style={{ fontSize: u(4.4), color: brand.ink70 }}>
            {w.counter.main}{w.counter.sub && <> · {w.counter.sub}</>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Crema: quiet and editorial, cream with a fine pink frame, the title in the deep rose, the code centred. */
function Crema(p: PosterProps & { title: string }) {
  const w = words(p.langs);
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.cream, padding: u(10) }}>
      <div style={{ position: 'absolute', inset: u(10), border: `${u(0.8)} solid ${brand.rosePinkDeep}`, borderRadius: u(6) }} />
      <div style={{ position: 'relative', height: '100%', padding: u(14), display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <Logo size={34} />
        <div style={{ marginTop: u(8), fontSize: u(4.6), letterSpacing: '0.3em', textTransform: 'uppercase', color: brand.rosePinkDeep, fontWeight: 600 }}>
          {w.hiring.main}{w.hiring.sub && <> · {w.hiring.sub}</>}
        </div>
        <div style={{ marginTop: u(6), fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(titleSize(p.title, 26)), lineHeight: 1, letterSpacing: '-0.02em', color: brand.ink }}>
          {p.title}
        </div>
        <div style={{ width: u(24), height: u(1.4), background: brand.rosePink, margin: `${u(8)} 0`, borderRadius: u(1) }} />
        <div style={{ fontSize: u(6.4), lineHeight: 1.35, maxWidth: u(140) }}>
          {w.tagline.main}{w.tagline.sub && <><br /><span style={{ color: brand.ink70 }}>{w.tagline.sub}</span></>}
        </div>
        {facts(p.job, p.langs).length > 0 && (
          <div style={{ marginTop: u(6), display: 'flex', gap: u(3), flexWrap: 'wrap', justifyContent: 'center' }}>
            {facts(p.job, p.langs).map((f) => (
              <span key={f} style={{ background: brand.roseWash, borderRadius: u(20), padding: `${u(1.6)} ${u(5)}`, fontSize: u(4.6), fontWeight: 600 }}>{f}</span>
            ))}
          </div>
        )}
        <div style={{ marginTop: 'auto', display: 'grid', justifyItems: 'center', gap: u(3) }}>
          <div style={{ padding: u(3), background: brand.white, borderRadius: u(4), boxShadow: `0 0 0 ${u(0.5)} ${brand.ink12}` }}>
            <QrCode url={p.qrUrl} size={48} />
          </div>
          <div style={{ fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(6.4) }}>
            {w.scan.main}{w.scan.sub && <span style={{ fontWeight: 500, color: brand.ink70 }}> · {w.scan.sub}</span>}
          </div>
          <div style={{ display: 'flex', gap: u(6), flexWrap: 'wrap', justifyContent: 'center', fontSize: u(4.2), fontWeight: 600 }}>
            {p.contact.email && <span>{p.contact.email}</span>}
            {p.contact.instagram && <span>@{p.contact.instagram}</span>}
            {p.contact.whatsapp && <span>WhatsApp {p.contact.whatsapp}</span>}
          </div>
          <div style={{ fontSize: u(4), color: brand.ink70 }}>{w.counter.main}{w.counter.sub && <> · {w.counter.sub}</>}</div>
        </div>
      </div>
    </div>
  );
}

/** Matcha: green and cream with tear-off tabs along the bottom, each with the way to reach us. */
function Matcha(p: PosterProps & { title: string }) {
  const w = words(p.langs);
  const TABS = 8;
  // Each tab a few short lines, so they fit across it once it's turned on its side.
  const tab = [p.contact.whatsapp ? `WhatsApp ${p.contact.whatsapp}` : p.contact.email, p.contact.instagram ? `@${p.contact.instagram}` : null, p.shortUrl]
    .filter((x): x is string => !!x);
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.cream, display: 'flex', flexDirection: 'column' }}>
      <div style={{ background: brand.matchaGreen, color: brand.cream, padding: u(16), paddingBottom: u(12), flex: '0 0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: u(5) }}>
          <Logo size={24} ring={brand.cream} />
          <div style={{ fontSize: u(4.6), letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 600 }}>Easy Beans Coffee</div>
        </div>
        <div style={{ marginTop: u(12), fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(17), lineHeight: 0.95, textTransform: 'uppercase', letterSpacing: '-0.01em' }}>
          {w.hiring.main}
        </div>
        {w.hiring.sub && <div style={{ fontSize: u(7), fontWeight: 600, marginTop: u(2), color: brand.matchaTint, textTransform: 'uppercase' }}>{w.hiring.sub}</div>}
        <div style={{ marginTop: u(8), fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(titleSize(p.title, 20)), lineHeight: 1, color: brand.white }}>{p.title}</div>
        {facts(p.job, p.langs).length > 0 && <div style={{ marginTop: u(4), fontSize: u(5.4), fontWeight: 600 }}>{facts(p.job, p.langs).join('  ·  ')}</div>}
      </div>
      <div style={{ flex: '1 1 auto', padding: `${u(10)} ${u(16)}`, display: 'flex', gap: u(10), alignItems: 'center' }}>
        <div style={{ display: 'grid', justifyItems: 'center', gap: u(2) }}>
          <div style={{ padding: u(2.5), background: brand.white, borderRadius: u(4), border: `${u(1)} solid ${brand.matchaGreen}` }}>
            <QrCode url={p.qrUrl} size={46} dark={brand.matchaGreenDeep} />
          </div>
        </div>
        <div style={{ display: 'grid', gap: u(4), minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-poppins)', fontWeight: 600, fontSize: u(7.4), lineHeight: 1.05, color: brand.matchaGreenDeep }}>
            {w.scan.main}{w.scan.sub && <div style={{ fontSize: u(4.8), fontWeight: 500 }}>{w.scan.sub}</div>}
          </div>
          <div style={{ fontSize: u(5), lineHeight: 1.3 }}>{w.tagline.main}{w.tagline.sub && <><br /><span style={{ color: brand.ink70 }}>{w.tagline.sub}</span></>}</div>
          <Ways contact={p.contact} color={brand.ink} size={4.3} />
          <div style={{ fontSize: u(4.2), color: brand.ink70 }}>{w.counter.main}{w.counter.sub && <> · {w.counter.sub}</>}</div>
        </div>
      </div>
      {/* Tear-off tabs: cut along the dashes, so passers-by take the way to apply with them. */}
      <div style={{ flex: '0 0 auto', height: u(52), display: 'grid', gridTemplateColumns: `repeat(${TABS}, 1fr)`, borderTop: `${u(0.5)} dashed ${brand.ink45}` }}>
        {Array.from({ length: TABS }, (_, i) => (
          <div key={i} style={{ borderLeft: i ? `${u(0.5)} dashed ${brand.ink45}` : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <div style={{ transform: 'rotate(-90deg)', whiteSpace: 'nowrap', fontSize: u(2.9), lineHeight: 1.3, textAlign: 'left' }}>
              <div style={{ fontWeight: 600, color: brand.matchaGreenDeep }}>{w.tear.main}</div>
              {tab.map((line) => <div key={line}>{line}</div>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** One poster, the size of the paper, ready to print. */
export function JobPoster(props: PosterProps) {
  const title = props.job?.title ?? (props.title?.trim() || 'Baristas');
  const style = {
    '--u': props.size === 'a3' ? '1.41421mm' : '1mm',
    width: u(210),
    height: u(297),
    position: 'relative',
    overflow: 'hidden',
    background: brand.cream,
    printColorAdjust: 'exact',
    WebkitPrintColorAdjust: 'exact',
  } as CSSProperties;
  const Design = props.design === 'crema' ? Crema : props.design === 'matcha' ? Matcha : Rosa;
  return (
    <div className="poster" data-testid="job-poster" data-design={props.design} style={style}>
      <Design {...props} title={title} />
    </div>
  );
}
