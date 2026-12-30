import { NextResponse, type NextRequest } from 'next/server';
import { DEFAULT_PHOTO_CACHE_SECONDS, isMenuPhotoHost } from '@/features/menu/livePhoto';
import { getAgentMenu } from '@/server/businessAgent/menuFeed';

/**
 * A menu photo, as the customer's device should keep it.
 *
 * The photos are Square's (see features/menu/livePhoto). Next's image optimizer
 * resizes them, but it always tells the device to keep the result for the same
 * fixed time. This serves the optimizer's copy with the time the owner chose
 * in the Business Agent (Menu → Website), which the agent sends with its
 * menu feed; 30 days until it does. Only Square's image hosts, only the widths
 * the optimizer itself accepts, so it can't be used to fetch anything else.
 */

async function photoCacheSeconds(): Promise<number> {
  return (await getAgentMenu())?.website?.photo_cache_seconds ?? DEFAULT_PHOTO_CACHE_SECONDS;
}

/** Next's default device and image sizes: the only widths /_next/image serves. */
const WIDTHS = new Set([16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]);

/** How long the CDN in front of the site keeps a copy, so a new choice reaches devices within the hour. */
const EDGE_SECONDS = 60 * 60;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const width = Number(params.get('w'));
  let src: URL;
  try {
    src = new URL(params.get('src') ?? '');
  } catch {
    return new NextResponse('Not a photo address.', { status: 400 });
  }
  if (!isMenuPhotoHost(src) || !WIDTHS.has(width)) return new NextResponse('Not a menu photo.', { status: 400 });

  const optimizer = new URL('/_next/image', request.nextUrl.origin);
  optimizer.searchParams.set('url', src.toString());
  optimizer.searchParams.set('w', String(width));
  optimizer.searchParams.set('q', '80');

  const [upstream, seconds] = await Promise.all([
    fetch(optimizer, { headers: { accept: request.headers.get('accept') ?? 'image/webp,image/*' }, cache: 'no-store', signal: AbortSignal.timeout(15_000) }).catch(() => null),
    photoCacheSeconds(),
  ]);
  // The optimizer not answering in time is a missing photo (the page shows its own art), never a request left open.
  if (!upstream) return new NextResponse('Photo unavailable.', { status: 504 });
  if (!upstream.ok || !upstream.body) return new NextResponse('Photo unavailable.', { status: upstream.status || 502 });

  return new NextResponse(upstream.body, {
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'image/webp',
      'cache-control':
        seconds > 0
          ? `public, max-age=${seconds}, s-maxage=${Math.min(seconds, EDGE_SECONDS)}`
          : `public, max-age=0, must-revalidate, s-maxage=${EDGE_SECONDS}`,
      // The optimizer picks AVIF or WebP from what the device accepts.
      vary: 'Accept',
    },
  });
}
