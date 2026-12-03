/**
 * The pinned banner + header, in px, so a page that sizes itself to the screen
 * can take exactly the rest of the viewport. Change the header's height
 * (components/layout/Header) and this together.
 */
export const HEADER_HEIGHT = { xs: 100, md: 108 } as const;

/** `calc(100dvh - header)`, for the `height`/`minHeight` of a full-screen page. */
export const BELOW_HEADER = {
  xs: `calc(100dvh - ${HEADER_HEIGHT.xs}px)`,
  md: `calc(100dvh - ${HEADER_HEIGHT.md}px)`,
} as const;
