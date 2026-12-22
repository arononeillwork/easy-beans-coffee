'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { createSvgIcon } from '@mui/material/utils';
import { brand, motion } from '@/theme/brand';

/**
 * An extra a drink can be made with ("Iced", "In a can"), as a card you tap to
 * switch on: a glyph in a disc, the label, and the same ring-and-check the milk
 * and syrup lists below it use. On, the card takes the drink's accent: the disc
 * fills, the ring becomes a check, and the card washes in a tint of it.
 *
 * A real `role="switch"` button, so a screen reader says "Iced, switch, on"
 * and Space toggles it.
 */
export function ToggleChip({
  label,
  icon,
  checked,
  onChange,
  accent,
  compact = false,
}: {
  label: string;
  icon: React.ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  /** The drink's text-safe accent (a deep hex step). */
  accent: string;
  /** The narrow one beside the photo on a phone: no ring, the filled disc says it is on. */
  compact?: boolean;
}) {
  const ease = `${motion.base} ${motion.easeOutSoft}`;
  return (
    <Box
      component="button"
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      sx={{
        display: 'flex',
        alignItems: 'center',
        // Two side by side on a phone, in Spanish, still fit "Con hielo" whole.
        gap: compact ? 0.875 : { xs: 1, sm: 1.25 },
        width: '100%',
        minWidth: 0,
        minHeight: compact ? 48 : 56,
        pl: compact ? 0.875 : 1,
        pr: compact ? 0.75 : { xs: 1.25, sm: 1.5 },
        py: compact ? 0.75 : 1,
        border: 0,
        borderRadius: '18px',
        cursor: 'pointer',
        fontFamily: 'inherit',
        textAlign: 'left',
        backgroundColor: checked ? `color-mix(in srgb, ${accent} 9%, ${brand.white})` : brand.white,
        boxShadow: checked ? `inset 0 0 0 1.5px ${accent}` : `inset 0 0 0 1px ${brand.ink12}`,
        transition: `background-color ${ease}, box-shadow ${ease}, transform ${motion.fast} ${motion.easeStandard}`,
        WebkitTapHighlightColor: 'transparent',
        '@media (hover: hover)': {
          '&:hover': {
            boxShadow: checked ? `inset 0 0 0 1.5px ${accent}` : `inset 0 0 0 1px ${brand.ink45}`,
          },
        },
        '&:active': { transform: 'scale(0.97)' },
        '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: 2 },
        '@media (prefers-reduced-motion: reduce)': {
          transition: 'none',
          '&:active': { transform: 'none' },
          '& *': { transition: 'none !important' },
        },
      }}
    >
      {/* The disc: the glyph on stone when off, white on the accent when on. */}
      <Box
        aria-hidden
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: compact ? 30 : { xs: 34, sm: 38 },
          height: compact ? 30 : { xs: 34, sm: 38 },
          flexShrink: 0,
          borderRadius: '50%',
          backgroundColor: checked ? accent : brand.limewashTint,
          color: checked ? brand.white : brand.ink70,
          transition: `background-color ${ease}, color ${ease}`,
          '& svg': {
            fontSize: '1.2rem',
            transform: checked ? 'rotate(0deg) scale(1)' : 'rotate(-12deg) scale(0.92)',
            transition: `transform ${motion.slow} ${motion.easeOutSoft}`,
          },
        }}
      >
        {icon}
      </Box>

      <Typography
        component="span"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          fontSize: compact ? '0.875rem' : '0.9375rem',
          fontWeight: checked ? 600 : 500,
          color: checked ? brand.ink : brand.ink70,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          transition: `color ${ease}`,
        }}
      >
        {label}
      </Typography>

      {/* Ring when off, a filled check when on: the lists' own marker. */}
      {!compact && <Box
        aria-hidden
        sx={{
          position: 'relative',
          width: 22,
          height: 22,
          flexShrink: 0,
          borderRadius: '50%',
          boxShadow: checked ? 'none' : `inset 0 0 0 1.5px ${brand.ink12}`,
          transition: `box-shadow ${ease}`,
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '50%',
            backgroundColor: accent,
            color: brand.white,
            opacity: checked ? 1 : 0,
            transform: checked ? 'scale(1)' : 'scale(0.4)',
            transition: `opacity ${motion.fast} linear, transform ${motion.base} cubic-bezier(.34,1.56,.64,1)`,
          }}
        >
          <CheckRoundedIcon sx={{ fontSize: '0.95rem' }} />
        </Box>
      </Box>}
    </Box>
  );
}

/** A drinks can: body, rims and the ring pull. MUI has no can glyph. */
export const CanIcon = createSvgIcon(
  <g fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round">
    <path d="M8.25 3.5h7.5l1.25 1.75v13.5L15.75 20.5h-7.5L7 18.75V5.25z" />
    <path d="M7 6.5h10M7 17.5h10" />
    <path d="M10.75 4.75h2.5" />
  </g>,
  'Can',
);
