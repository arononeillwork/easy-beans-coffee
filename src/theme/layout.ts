/**
 * The pinned banner + header, in px, so a page that sizes itself to the screen
 * can take exactly the rest of the viewport. Change the header's height
 * (components/layout/Header) and this together.
 */
export const HEADER_HEIGHT = { xs: 100, md: 108 } as const;

/** The banner's real height, which AnnouncementBar keeps up to date: on a phone its text can take two lines. */
export const BANNER_HEIGHT_VAR = '--ebc-banner-height';

/** The bottom of the pinned banner + header, plus `gap` px: for what sticks, or scrolls to rest, right under it. */
export const belowPinned = (gap = 0) => ({
  xs: `calc(var(${BANNER_HEIGHT_VAR}, 40px) + ${HEADER_HEIGHT.xs - 40 + gap}px)`,
  md: `calc(var(${BANNER_HEIGHT_VAR}, 40px) + ${HEADER_HEIGHT.md - 40 + gap}px)`,
});

/** `calc(100dvh - header)`, for the `height`/`minHeight` of a full-screen page. */
export const BELOW_HEADER = {
  xs: `calc(100dvh - ${HEADER_HEIGHT.xs}px)`,
  md: `calc(100dvh - ${HEADER_HEIGHT.md}px)`,
} as const;
