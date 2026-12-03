import { Suspense } from 'react';
import { DESIGNS, JobPoster, LANG_MODES, SIZES, type Design, type LangMode, type PosterProps, type Size } from './JobPoster';
import { PosterToolbar } from './PosterToolbar';

const pick = <T extends string>(list: readonly T[], v: string | string[] | undefined): T =>
  (list.includes(v as T) ? (v as T) : list[0]);

export type PosterSearch = Record<string, string | string[] | undefined>;

/** The poster with its toolbar on screen; printed, the poster alone on its paper with no margins. */
export function PosterPage({ search, ...rest }: Omit<PosterProps, 'design' | 'langs' | 'size'> & { search: PosterSearch }) {
  const design: Design = pick(DESIGNS, search.design);
  const langs: LangMode = pick(LANG_MODES, search.langs);
  const size: Size = pick(SIZES, search.size);
  return (
    <>
      <style>{`
        @page { size: ${size.toUpperCase()} portrait; margin: 0; }
        @media print {
          body { background: none !important; }
          .no-print { display: none !important; }
          .poster-stage { padding: 0 !important; }
          .poster-shadow { box-shadow: none !important; }
        }
      `}</style>
      <Suspense fallback={null}>
        <PosterToolbar groups={[
          { name: 'Design', choices: [
            { key: 'design', value: 'rosa', label: 'Rosa' },
            { key: 'design', value: 'crema', label: 'Crema' },
            { key: 'design', value: 'matcha', label: 'Matcha (tear-off)' },
          ] },
          { name: 'Language', choices: [
            { key: 'langs', value: 'both', label: 'ES + EN' },
            { key: 'langs', value: 'es', label: 'Español' },
            { key: 'langs', value: 'en', label: 'English' },
          ] },
          { name: 'Paper', choices: [
            { key: 'size', value: 'a4', label: 'A4' },
            { key: 'size', value: 'a3', label: 'A3' },
          ] },
        ]} />
      </Suspense>
      <div className="poster-stage" style={{ display: 'flex', justifyContent: 'center', padding: '0 16px 40px', overflowX: 'auto' }}>
        <div style={{ boxShadow: '0 2px 4px rgba(26,26,26,.06), 0 16px 40px rgba(26,26,26,.12)' }} className="poster-shadow">
          <JobPoster design={design} langs={langs} size={size} {...rest} />
        </div>
      </div>
    </>
  );
}
