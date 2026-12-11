'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { createSvgIcon } from '@mui/material/utils';
import { brand, motion, radius, shadow } from '@/theme/brand';

/**
 * An on/off switch drawn as a pill: glyph, label, and a small track on the
 * right whose knob slides across when it is on. The studio uses a row of these
 * for the extras a drink can be made with ("Iced", "In a can"), each one a
 * yes/no rather than a pick from a list.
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
}: {
  label: string;
  icon: React.ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  /** The drink's accent, used for the track when on. */
  accent: string;
}) {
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
        gap: 1,
        width: '100%',
        minWidth: 0,
        pl: 1.75,
        pr: 1.25,
        py: 1.15,
        border: 0,
        borderRadius: radius.pill,
        cursor: 'pointer',
        fontFamily: 'inherit',
        backgroundColor: checked ? brand.white : brand.limewashTint,
        boxShadow: checked ? `${shadow.soft}, inset 0 0 0 1.5px ${accent}` : shadow.insetHairline,
        color: checked ? brand.ink : brand.ink70,
        transition: `background-color ${motion.fast} ${motion.easeStandard}, box-shadow ${motion.fast} ${motion.easeStandard}, color ${motion.fast} ${motion.easeStandard}`,
        '& > svg': { fontSize: '1.125rem', flexShrink: 0, color: checked ? accent : 'inherit' },
        '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: 2 },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      {icon}
      <Typography
        component="span"
        sx={{
          flexGrow: 1,
          textAlign: 'left',
          fontSize: '0.9375rem',
          fontWeight: checked ? 500 : 400,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {label}
      </Typography>
      {/* The track and its knob. */}
      <Box
        aria-hidden
        sx={{
          position: 'relative',
          flexShrink: 0,
          width: 34,
          height: 20,
          borderRadius: radius.pill,
          backgroundColor: checked ? accent : brand.ink12,
          transition: `background-color ${motion.fast} ${motion.easeStandard}`,
          '&::after': {
            content: '""',
            position: 'absolute',
            top: 2,
            left: 2,
            width: 16,
            height: 16,
            borderRadius: '50%',
            backgroundColor: brand.white,
            boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
            transform: checked ? 'translateX(14px)' : 'none',
            transition: `transform ${motion.base} ${motion.easeOutSoft}`,
          },
          '@media (prefers-reduced-motion: reduce)': {
            transition: 'none',
            '&::after': { transition: 'none' },
          },
        }}
      />
    </Box>
  );
}

/** A drinks can: body, rims and the ring pull. MUI has no can glyph. */
export const CanIcon = createSvgIcon(
  <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round">
    <path d="M8.5 3h7l1.25 2v14l-1.25 2h-7l-1.25-2V5z" />
    <path d="M7.25 5h9.5M7.25 19h9.5" />
    <path d="M11 3.9h2" strokeLinecap="round" />
  </g>,
  'Can',
);
