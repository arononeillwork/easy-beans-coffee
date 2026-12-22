'use client';

import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { brand, motion, radius, shadow } from '@/theme/brand';
import { isSceneFrame } from '../drinkArt';
import type { FamilyPalette } from '../palette';

/**
 * The stage: one drink, lit from behind, that you swipe or step sideways to
 * change.
 *
 * How it is drawn, in layers, back to front:
 *
 *   1. The band behind it is plain white, painted by the parent (see
 *      MenuStudio). The café asked for the photo alone: the tinted wash, the
 *      blurred glow and the oversized drink-name watermark that used to sit
 *      behind the cup are all gone.
 *   2. The strip of photographs. A real horizontal scroll container with CSS
 *      scroll-snap — native scrolling gets momentum and rubber-banding right
 *      for free — read back with an IntersectionObserver, so which drink is
 *      "current" survives resizes and zoom without arithmetic. (There used to
 *      be a blurred colour glow under the cup; the café asked for the photo
 *      alone.)
 *   3. Glass arrows and the position dots, for everyone who does not think to
 *      swipe a web page.
 *
 * Two selection sources meet here and must not fight. A selection made
 * elsewhere (rail, arrows, section switch) scrolls the strip and mutes the
 * observer until the scroll *arrives* — not for a guessed duration. A
 * selection made by the strip itself (a swipe) is marked `fromScroll` and
 * answered with nothing at all: the cup is already in front of the reader, and
 * a programmatic scroll issued mid-gesture drags the swipe back to the drink
 * it just left.
 */

/** Room kept on the right of a phone's stage for the buttons beside the cup. */
const ASIDE_WIDTH = 140;

const USER_INPUT = ['pointerdown', 'wheel', 'touchstart'] as const;

export interface StagePanel {
  id: string;
  /** Resolved photograph, or null when the library has none yet. */
  src: string | null;
  /** Display name, for the watermark and the dots. */
  name: string;
  alt: string;
  palette: FamilyPalette;
  /** On a phone this drink's photo moves left, to make room for `aside`. */
  hasAside?: boolean;
}

export function DrinkStage({
  panels,
  activeIndex,
  onActiveChange,
  emptyLabel,
  prevLabel,
  nextLabel,
  aside,
}: {
  panels: StagePanel[];
  activeIndex: number;
  onActiveChange: (index: number) => void;
  emptyLabel: string;
  prevLabel: string;
  nextLabel: string;
  /** Buttons shown beside the current photo, below the laptop layout only. */
  aside?: React.ReactNode;
}) {
  // Decided by the section, not the drink, so swiping never changes the height.
  const roomy = panels.some((panel) => panel.hasAside);
  const asideRight = aside ? ASIDE_WIDTH : 0;
  const scroller = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const settling = useRef(false);
  const fromScroll = useRef(false);
  /** When a hand last touched the strip — the mark of a genuine swipe. */
  const lastInputAt = useRef(0);
  /** Mirror of the prop, so the observer can tell a real change from an echo. */
  const activeRef = useRef(activeIndex);
  activeRef.current = activeIndex;

  // A permanent ear on the strip. The observer below needs to know whether a
  // movement was made by a person, and every human gesture — finger, wheel,
  // trackpad — announces itself through one of these first.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const mark = () => {
      lastInputAt.current = Date.now();
    };
    for (const event of USER_INPUT) root.addEventListener(event, mark, { passive: true });
    return () => {
      for (const event of USER_INPUT) root.removeEventListener(event, mark);
    };
  }, [panels.length]);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (settling.current) return;
        let best: { index: number; ratio: number } | null = null;
        for (const entry of entries) {
          const index = panelRefs.current.indexOf(entry.target as HTMLDivElement);
          if (index === -1) continue;
          if (!best || entry.intersectionRatio > best.ratio) {
            best = { index, ratio: entry.intersectionRatio };
          }
        }
        if (best && best.ratio > 0.6 && best.index !== activeRef.current) {
          if (Date.now() - lastInputAt.current < 2000) {
            // A hand moved the strip: the strip is the truth.
            fromScroll.current = true;
            onActiveChange(best.index);
          } else {
            // Nobody touched it — a rotation, a resize, a screenshot capture
            // shook the scroll position loose. The customer's selection
            // outranks a relayout; put the strip back where they left it.
            const target = panelRefs.current[activeRef.current];
            if (target) {
              settling.current = true;
              root.scrollTo({ left: target.offsetLeft, behavior: 'auto' });
              setTimeout(() => {
                settling.current = false;
              }, 200);
            }
          }
        }
      },
      { root, threshold: [0.25, 0.6, 0.9] },
    );

    for (const panel of panelRefs.current) {
      if (panel) observer.observe(panel);
    }
    return () => observer.disconnect();
  }, [onActiveChange, panels.length]);

  useEffect(() => {
    // A swipe already put the cup on screen; answer it with nothing.
    if (fromScroll.current) {
      fromScroll.current = false;
      return;
    }

    const target = panelRefs.current[activeIndex];
    const root = scroller.current;
    if (!target || !root) return;
    if (Math.abs(target.offsetLeft - root.scrollLeft) < 4) return;

    settling.current = true;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const release = () => {
      settling.current = false;
      clearTimeout(fallback);
      root.removeEventListener('scroll', onScroll);
      for (const event of USER_INPUT) root.removeEventListener(event, release);
    };
    const onScroll = () => {
      if (Math.abs(root.scrollLeft - target.offsetLeft) < 4) release();
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    // The strip always yields to a human: any direct input abandons the
    // programmatic scroll and hands the observer straight back.
    for (const event of USER_INPUT) root.addEventListener(event, release, { passive: true });
    // A smooth scroll can be cancelled from outside (another scroll, a layout
    // shift, a screenshotter). If it never arrives, jump the rest of the way —
    // an instant scroll cannot be cancelled — so the strip and the selection
    // can never be left disagreeing, with the observer then "correcting" a
    // choice the customer explicitly made.
    fallback = setTimeout(() => {
      if (Math.abs(root.scrollLeft - target.offsetLeft) > 4) {
        root.scrollTo({ left: target.offsetLeft, behavior: 'auto' });
      }
      release();
    }, 1200);

    root.scrollTo({
      left: target.offsetLeft,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });

    return release;
  }, [activeIndex, panels.length]);

  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        // On a tablet the cup and its buttons stay together in the middle.
        maxWidth: { xs: roomy ? 560 : 'none', md: 'none' },
        mx: { xs: 'auto', md: 0 },
        // On a laptop the parent is a fixed-height column: the cup takes the
        // height the title and rail leave over.
        flex: { md: '1 1 0' },
        minHeight: { md: 0 },
      }}
    >
      {/* Layer 2: the photographs, on plain white. */}
      <Box
        ref={scroller}
        role="group"
        aria-roledescription="carousel"
        sx={{
          // No z-index here, deliberately: a stacking context would isolate
          // the multiply-blended cups from the watermark and wash behind them.
          // DOM order alone paints the strip above both.
          position: 'relative',
          display: 'flex',
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          height: {
            // Taller beside the buttons, so the cup is always the bigger thing.
            xs: roomy ? 'clamp(276px, 40vh, 340px)' : 'clamp(240px, 34vh, 340px)',
            md: '100%',
          },
        }}
      >
        {panels.map((panel, index) => (
          <Box
            key={panel.id}
            ref={(node: HTMLDivElement | null) => {
              panelRefs.current[index] = node;
            }}
            data-drink={panel.id}
            role="group"
            aria-roledescription="slide"
            aria-label={panel.alt}
            sx={{
              flex: '0 0 100%',
              scrollSnapAlign: 'center',
              scrollSnapStop: 'always',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pt: { xs: roomy ? 0.5 : 2, md: 2 },
              pb: { xs: roomy ? 2.5 : 2, md: 2 },
              pr: { xs: panel.hasAside ? `${ASIDE_WIDTH}px` : 0, md: 0 },
            }}
          >
            {panel.src ? (
              <StageImage src={panel.src} alt={panel.alt} eager={Math.abs(index - activeIndex) <= 1} />
            ) : (
              <EmptyPlate label={emptyLabel} />
            )}
          </Box>
        ))}
      </Box>

      {aside && (
        <Box
          sx={{
            display: { xs: 'block', md: 'none' },
            position: 'absolute',
            top: '50%',
            right: 12,
            width: ASIDE_WIDTH - 12,
            transform: 'translateY(-50%)',
            zIndex: 2,
          }}
        >
          {aside}
        </Box>
      )}

      {/* Layer 3: arrows and dots. */}
      {panels.length > 1 && (
        <>
          <StageArrow
            side="left"
            inset={aside ? 2 : 10}
            label={prevLabel}
            disabled={activeIndex <= 0}
            onClick={() => onActiveChange(Math.max(0, activeIndex - 1))}
          />
          <StageArrow
            side="right"
            inset={aside ? asideRight + 2 : 10}
            label={nextLabel}
            disabled={activeIndex >= panels.length - 1}
            onClick={() => onActiveChange(Math.min(panels.length - 1, activeIndex + 1))}
          />

          <Box
            sx={{
              position: 'absolute',
              left: 0,
              right: { xs: asideRight, md: 0 },
              bottom: 10,
              zIndex: 2,
              display: 'flex',
              justifyContent: 'center',
              gap: 0.75,
            }}
          >
            {panels.map((panel, index) => {
              const current = index === activeIndex;
              return (
                <Box
                  key={panel.id}
                  component="button"
                  type="button"
                  aria-label={panel.name}
                  aria-current={current || undefined}
                  onClick={() => onActiveChange(index)}
                  sx={{
                    width: current ? 20 : 6,
                    height: 6,
                    p: 0,
                    border: 0,
                    borderRadius: 3,
                    cursor: 'pointer',
                    backgroundColor: current ? brand.ink : 'rgba(26,26,26,0.22)',
                    transition: `width ${motion.base} ${motion.easeOutSoft}, background-color ${motion.fast} linear`,
                    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                  }}
                />
              );
            })}
          </Box>
        </>
      )}
    </Box>
  );
}

/** Frosted-glass step arrow, floating on the wash. */
function StageArrow({
  side,
  inset,
  label,
  disabled,
  onClick,
}: {
  side: 'left' | 'right';
  /** Distance from its edge on a phone, in px. */
  inset: number;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = side === 'left' ? ChevronLeftRoundedIcon : ChevronRightRoundedIcon;
  return (
    <Box
      component="button"
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      sx={{
        position: 'absolute',
        top: '50%',
        [side]: { xs: `${inset}px`, sm: `${inset + 10}px`, md: '20px' },
        transform: 'translateY(-50%)',
        zIndex: 2,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 44,
        height: 44,
        border: '1px solid rgba(255,255,255,0.65)',
        borderRadius: '50%',
        backgroundColor: 'rgba(255,255,255,0.55)',
        backdropFilter: 'blur(8px)',
        color: brand.ink,
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.3 : 1,
        boxShadow: shadow.soft,
        transition: `opacity ${motion.fast} linear, transform ${motion.base} ${motion.easeOutSoft}, box-shadow ${motion.base} ${motion.easeOutSoft}`,
        '@media (hover: hover)': {
          '&:hover:not(:disabled)': {
            boxShadow: shadow.lift,
            transform: 'translateY(-50%) scale(1.06)',
          },
        },
        '&:active:not(:disabled)': { transform: 'translateY(-50%) scale(0.94)' },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <Icon aria-hidden />
    </Box>
  );
}

/**
 * The cup, cross-faded when the choice underneath it changes, riding a slow
 * drift so the stage never reads as a still.
 *
 * Swapping `src` on a single element makes the cup blink white for a frame on
 * every press of Hot/Iced — the one interaction this screen is built around —
 * so the outgoing frame is held underneath until the incoming one has decoded.
 * Plain <img> rather than next/image on purpose: these files are already
 * encoded to exactly the size they render at (see scripts/fetch-drink-art), so
 * the optimiser has nothing to add and its URL indirection would defeat the
 * preloading in MenuStudio.
 */
function StageImage({ src, alt, eager }: { src: string; alt: string; eager: boolean }) {
  const [frames, setFrames] = useState<{ current: string; outgoing: string | null }>({
    current: src,
    outgoing: null,
  });

  useEffect(() => {
    setFrames((previous) =>
      previous.current === src ? previous : { current: src, outgoing: previous.current },
    );
  }, [src]);

  return (
    // No transform or animation on this wrapper: either would create a
    // stacking context and cut the blended imgs off from the stage behind.
    <Box sx={{ position: 'relative', width: '100%', height: '100%' }}>
      {frames.outgoing && (
        <StageFrame
          key={frames.outgoing}
          src={frames.outgoing}
          alt=""
          fading
          eager
          onDone={() => setFrames((previous) => ({ ...previous, outgoing: null }))}
        />
      )}
      <StageFrame key={frames.current} src={frames.current} alt={alt} eager={eager} />
    </Box>
  );
}

function StageFrame({
  src,
  alt,
  eager,
  fading = false,
  onDone,
}: {
  src: string;
  alt: string;
  eager: boolean;
  fading?: boolean;
  onDone?: () => void;
}) {
  const scene = isSceneFrame(src);
  return (
    <Box
      component="img"
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      onAnimationEnd={onDone}
      sx={{
        position: 'absolute',
        // A photograph is given a frame and inset from the edges; a cut-out
        // fills the stage and blends into it.
        ...(scene
          ? {
              inset: '0 auto',
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'min(64%, 300px)',
              height: '100%',
              objectFit: 'cover',
              borderRadius: `${radius.xl}px`,
              boxShadow: shadow.lift,
            }
          : {
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              // See the layer notes at the top of the file: multiply is what
              // lets the studio white behind every cup disappear into the
              // stage and the watermark show through.
              mixBlendMode: 'multiply',
              // Lifts the studio's near-white (245–254) to pure white so the
              // photo's edge never shows as a faint box on the wash — the
              // blurred glow used to hide it.
              filter: 'brightness(1.04)',
            }),
        // Fade and drift ride the same property; the drift is only for
        // cut-outs — a framed photograph should hang still (and owns its
        // transform for centring anyway).
        animation: fading
          ? `stage-out ${motion.base} ${motion.easeOutSoft} forwards`
          : scene
            ? `stage-in ${motion.base} ${motion.easeOutSoft}`
            : `stage-in ${motion.base} ${motion.easeOutSoft}, stage-drift 7s ease-in-out ${motion.base} infinite alternate`,
        '@keyframes stage-in': {
          from: { opacity: 0 },
          to: { opacity: 1 },
        },
        '@keyframes stage-out': {
          from: { opacity: 1 },
          to: { opacity: 0 },
        },
        '@keyframes stage-drift': {
          from: { transform: 'translateY(3px)' },
          to: { transform: 'translateY(-5px)' },
        },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: fading ? 0 : 1 },
      }}
    />
  );
}

/** Stand-in for a drink the café has not photographed yet. */
function EmptyPlate({ label }: { label: string }) {
  return (
    <Box
      sx={{
        width: 'min(60vw, 240px)',
        maxWidth: '100%',
        maxHeight: '100%',
        aspectRatio: '3 / 4',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 3,
        borderRadius: 999,
        border: '1px dashed rgba(26,26,26,0.25)',
        backgroundColor: 'rgba(255,255,255,0.35)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <Typography variant="h6" component="p" sx={{ color: brand.ink45, textAlign: 'center' }}>
        {label}
      </Typography>
    </Box>
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
