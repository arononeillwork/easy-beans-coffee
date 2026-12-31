'use client';

import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import LocalCafeRoundedIcon from '@mui/icons-material/LocalCafeRounded';
import WalletIcon from '@mui/icons-material/Wallet';
import { useLanguage } from '@/i18n/LanguageProvider';
import { trackPurchase } from '@/features/analytics/client/analytics';
import { JoinClubButton } from '@/features/club/client/JoinClubButton';
import { clubAllowance, clubHoursLines, clubHoursText, parseClubHours } from '@/features/club/agentClub';
import { formatEuros } from '@/features/order/lib/price';
import { code128Bars, code128Encodable, code128Modules } from '@/shared/lib/code128';
import { brand, radius, shadow } from '@/theme/brand';
import { keepClubPass, keptClubPass } from '../clubPassCache';
import type { AccountClub } from '../types';

/** Quiet zone each side of the barcode, in modules (Code 128 asks for at least 10). */
const QUIET = 12;

/** Back from Square's checkout the pass takes a minute or two: asked for every 15 s, for up to 3 minutes. */
const REREAD_MS = 15_000;
const REREADS = (3 * 60_000) / REREAD_MS;

/** The agent couldn't be asked: asked again after 5 s, 15 s, 30 s, then every minute while the page is open. */
const RETRY_MS = [5_000, 15_000, 30_000, 60_000];

/** "7Q2K 9XMB": the member code in two groups, easy to read out or type at the till. */
export const groupedCode = (code: string) => (code.length > 4 ? `${code.slice(0, 4)} ${code.slice(4)}` : code);

/**
 * The coffee club, from the Business Agent (`/api/account/club`). A member gets
 * their pass to hold up at the counter: their name, this week's coffee, and their
 * email above their member code as a barcode, for the team to check. Someone who isn't a member gets how to join, while
 * the café is taking members. No club: nothing.
 *
 * The agent unreachable: a member still gets the pass this browser last read
 * (clubPassCache), with their barcode and without this week's coffee, which
 * can't be known; the club is asked for again until it answers.
 *
 * Back from the checkout (`?club=joined`) they're welcomed, and the club is
 * re-read until the pass arrives. Until then there's no join button, so nobody
 * pays twice while Square and the agent catch up. If Square couldn't take the
 * payment, that's said instead, with the way to try again.
 */
export function ClubCard({
  name,
  email,
  version = 0,
  onClub,
}: {
  name: string | null;
  email: string | null;
  /** Changed to have the club read again (it was just cancelled). */
  version?: number;
  /** Told the club as it's shown, for the rest of the page (cancelling it). */
  onClub?: (club: AccountClub | null) => void;
}) {
  const [club, setClub] = useState<AccountClub | null>(null);
  const [wallet, setWallet] = useState(false);
  const [joined] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('club') === 'joined',
  );
  const [slow, setSlow] = useState(false);
  /** Showing the pass as it was last read, because the agent can't be asked. */
  const [kept, setKept] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let rereads = 0;
    let retries = 0;

    const read = async () => {
      let next: AccountClub | null = null;
      let canWallet = false;
      // Known only from a clear answer: a failed request, a 5xx or `unavailable` says nothing about their club.
      let answered = false;
      try {
        const res = await fetch('/api/account/club');
        if (res.ok) {
          const body = (await res.json()) as { club: AccountClub | null; wallet?: boolean; unavailable?: boolean };
          answered = body.unavailable !== true;
          next = body.club;
          canWallet = body.wallet === true;
        } else if (res.status === 401) {
          // Signed out since: no card, and nothing to ask again.
          answered = true;
        }
      } catch {
        // The account page never fails over the club.
      }
      if (cancelled) return;
      if (!answered) {
        // Their pass as last read, if this browser has one; and asked again, quietly.
        const last = keptClubPass(email);
        if (last) {
          setClub(last);
          setKept(true);
        }
        timer = setTimeout(read, RETRY_MS[Math.min(retries, RETRY_MS.length - 1)]);
        retries += 1;
        return;
      }
      retries = 0;
      keepClubPass(email, next);
      setKept(false);
      setClub(next);
      setWallet(canWallet);
      if (!joined) return;
      if (next?.pass || next?.payment_failed) {
        // Welcomed with their pass, or told the payment didn't go through: a reload from here is just the account page.
        const url = new URL(window.location.href);
        url.searchParams.delete('club');
        window.history.replaceState(null, '', `${url.pathname}${url.search}`);
      } else if (rereads < REREADS) {
        rereads += 1;
        timer = setTimeout(read, REREAD_MS);
      } else {
        setSlow(true);
      }
    };

    void read();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [joined, email, version]);

  useEffect(() => {
    onClub?.(club);
  }, [club, onClub]);

  // Back from the checkout and a member (or Square still telling the agent so): a sale, counted once.
  const bought = joined && !club?.payment_failed && (!!club?.pass || slow);
  useEffect(() => {
    if (bought) trackPurchase('club');
  }, [bought]);

  if (!joined) return club ? <ClubPass club={club} name={name} email={email} wallet={wallet} kept={kept} /> : null;
  // Back from the checkout, the card declined: no welcome, the way to try again.
  if (club?.payment_failed && !club.pass) return <ClubPass club={club} name={name} email={email} wallet={wallet} kept={kept} />;
  return (
    <Stack spacing={3}>
      <Welcome waiting={club?.pass ? null : slow ? 'slow' : 'settingUp'} />
      {club?.pass && <ClubPass club={club} name={name} email={email} wallet={wallet} kept={kept} />}
    </Stack>
  );
}

/** "Welcome to the club", and while the pass is on its way, that it is. */
function Welcome({ waiting }: { waiting: 'settingUp' | 'slow' | null }) {
  const { t } = useLanguage();
  const labels = t.account;
  return (
    <Box
      data-testid="club-welcome"
      sx={{ backgroundColor: brand.matchaTint, borderRadius: `${radius.xl}px`, p: { xs: 3, md: 4 } }}
    >
      <Typography variant="h4" component="h2">
        {labels.clubWelcome}
      </Typography>
      {/* Always mounted, so a screen reader hears the text change. */}
      <Box role="status">
        {waiting && (
          <Typography sx={{ color: brand.ink70, mt: 1 }}>
            {waiting === 'slow' ? labels.clubSlow : labels.clubSettingUp}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/**
 * The card itself, for a club already read: the member's pass, the way to pay a payment that didn't go through,
 * or how to join; nothing when none applies. A payment owed never shows the barcode.
 */
export function ClubPass({
  club,
  name,
  email = null,
  wallet = false,
  kept = false,
}: {
  club: AccountClub;
  name: string | null;
  email?: string | null;
  /** The pass can go into Apple Wallet (the site has the Apple Wallet settings). */
  wallet?: boolean;
  /** The pass as last read, the agent unreachable: the barcode, and no word on this week's coffee or Wallet. */
  kept?: boolean;
}) {
  const { t, lang } = useLanguage();
  const labels = t.account;
  const pass = club.pass;
  const owed = club.payment_failed ?? null;
  if (!pass && !club.join_url && !owed) return null;

  const day = (date: string) =>
    new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
      new Date(`${date}T12:00:00Z`),
    );
  // So many a day, a week or a month (an older agent: one a day, or so many a week).
  const { coffees: n, period } = clubAllowance(club) ?? { coffees: club.coffees_per_week, period: 'week' as const };
  const left = pass?.left_this_week ?? 0;
  // What the pass says this period: ready, so many left, or all had (with when more come).
  const PERIOD_LINES = {
    day: { ready: labels.clubDailyReady, left: labels.clubDailyLeft, hadOne: labels.clubDailyHad, hadAll: labels.clubDailyHadAll },
    week: { ready: labels.clubReady, left: labels.clubLeft, hadOne: labels.clubHadOne, hadAll: labels.clubHadAll },
    month: { ready: labels.clubMonthlyReady, left: labels.clubMonthlyLeft, hadOne: labels.clubMonthlyHad, hadAll: labels.clubMonthlyHadAll },
  }[period];
  // Unlimited coffees: " (9:00–11:00)" where it's said.
  const hours = parseClubHours(club.hours);
  const at = hours ? ` (${clubHoursText(hours, lang === 'es' ? 'es' : 'en')})` : '';

  if (pass) {
    // What's left this period; a line with a place for the times has them underneath it, a line each.
    const leftLine =
      club.unlimited && left > 0
        ? labels.clubUnlimitedReady
        : left > 0
          ? (n === 1 ? PERIOD_LINES.ready : PERIOD_LINES.left)
          : (n === 1 ? PERIOD_LINES.hadOne : PERIOD_LINES.hadAll);
    const running = pass.standing === 'active' || pass.standing === 'ending';
    const times = running && hours && leftLine.includes('{hours}') ? clubHoursLines(hours, lang === 'es' ? 'es' : 'en') : [];
    return (
      <Box
        component="section"
        aria-label={club.name}
        data-testid="club-pass"
        sx={{ backgroundColor: brand.white, borderRadius: `${radius.xl}px`, boxShadow: shadow.soft, overflow: 'hidden' }}
      >
        {/* The card's face: Rose Pink, like the pass in Wallet. */}
        <Box
          sx={{
            backgroundColor: brand.rosePink,
            px: { xs: 3, md: 4 },
            py: { xs: 2.5, md: 3 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: brand.ink }}>
              Easy Beans Coffee
            </Typography>
            <Typography variant="h4" component="h2" sx={{ color: brand.ink }}>
              {club.name}
            </Typography>
          </Box>
          <Box
            aria-hidden
            sx={{
              flexShrink: 0,
              width: 48,
              height: 48,
              borderRadius: '50%',
              backgroundColor: brand.white,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <LocalCafeRoundedIcon sx={{ color: brand.rosePinkDeep }} />
          </Box>
        </Box>

        <Box sx={{ p: { xs: 3, md: 4 } }}>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: brand.ink45 }}>
            {labels.clubMember}
          </Typography>
          {/* The name, big: what the team reads to find them on the till. */}
          {name && (
            <Typography sx={{ fontSize: { xs: '1.75rem', md: '2rem' }, fontWeight: 600, lineHeight: 1.2, mb: 1 }}>{name}</Typography>
          )}
          {kept ? (
            <Typography data-testid="club-pass-kept" role="status" sx={{ color: brand.ink70 }}>
              {labels.clubKept}
            </Typography>
          ) : (
          <Status
            ready={pass.left_this_week > 0}
            text={
              pass.standing === 'payment_failed'
                ? labels.clubPaymentFailed
                : pass.standing === 'paused'
                  ? labels.clubPaused
                  : pass.standing === 'pending'
                    ? labels.clubStarts.replace('{date}', pass.started_on ? day(pass.started_on) : '–')
                    : leftLine.replace('{left}', String(left)).replace('{n}', String(n)).replace('{hours}', '')
            }
          />
          )}
          {!kept && times.length > 0 && (
            <Box data-testid="club-pass-times" sx={{ mt: 0.5, color: brand.ink70, fontSize: '0.9375rem' }}>
              {times.map((line) => (
                <Box key={line}>{line}</Box>
              ))}
            </Box>
          )}
          {!kept && pass.standing === 'ending' && pass.ends_on && (
            <Typography sx={{ fontSize: '0.875rem', color: brand.ink70, mt: 0.5 }}>
              {labels.clubEnds.replace('{date}', day(pass.ends_on))}
            </Typography>
          )}

          {pass.standing === 'payment_failed' && <PayAgain url={owed?.pay_url ?? null} label={labels.clubPayNow} testId="club-pay-now" />}

          {pass.standing !== 'payment_failed' && pass.card_code && code128Encodable(pass.card_code) ? (
            <Box sx={{ mt: 3, p: 2, backgroundColor: brand.white, border: `1px solid ${brand.ink06}`, borderRadius: `${radius.lg}px`, textAlign: 'center' }}>
              {/* Their email, right above the barcode: what the team checks against the till. */}
              {email && <PassEmail email={email} sx={{ mb: 1.5 }} />}
              <Barcode value={pass.card_code} label={labels.clubBarcode.replace('{code}', groupedCode(pass.card_code))} />
              <Typography sx={{ fontSize: '0.75rem', color: brand.ink45, mt: 1 }}>{labels.clubCode}</Typography>
              <Typography sx={{ fontFamily: 'monospace', fontSize: '1.25rem', letterSpacing: '0.12em', fontWeight: 600 }}>
                {groupedCode(pass.card_code)}
              </Typography>
            </Box>
          ) : (
            // No barcode yet: the email still goes on the pass.
            pass.standing !== 'payment_failed' && email && <PassEmail email={email} sx={{ mt: 2 }} />
          )}

          {pass.standing !== 'payment_failed' && (
            <Typography sx={{ fontSize: '0.75rem', color: brand.ink45, mt: 2, textAlign: 'center' }}>{labels.clubShow}</Typography>
          )}

          {wallet && !kept && pass.standing !== 'payment_failed' && pass.card_code && <AddToWallet lang={lang} label={labels.clubAddToWallet} />}
        </Box>
      </Box>
    );
  }

  return (
    <Box
      component="section"
      aria-label={club.name}
      sx={{ backgroundColor: brand.white, borderRadius: `${radius.xl}px`, boxShadow: shadow.soft, p: { xs: 3, md: 4 } }}
    >
      <Typography variant="h4" component="h2" sx={{ mb: 1 }}>
        {club.name}
      </Typography>

      {owed ? (
        // Signed up, but the first payment didn't go through: not a member yet, so no pass and no second sign-up.
        <Box data-testid="club-payment-failed">
          <Typography sx={{ fontWeight: 600, color: brand.rosePinkDeep }}>{labels.clubFirstFailedTitle}</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {labels.clubFirstFailed}
          </Typography>
          <PayAgain url={owed.pay_url} label={labels.clubTryAgain} testId="club-try-again" />
        </Box>
      ) : (
        <>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            {labels.clubJoinBody
              .replace(
                '{coffees}',
                club.unlimited
                  ? labels.clubUnlimited.replace('{hours}', at)
                  : period === 'day'
                    ? (n === 1 ? labels.clubDaily : labels.clubDailyMany).replace('{n}', String(n)).replace('{hours}', at)
                    : period === 'month'
                      ? (n === 1 ? labels.clubMonthly : labels.clubMonthlyMany).replace('{n}', String(n)).replace('{hours}', at)
                      : n === 1
                        ? labels.clubOne
                        : labels.clubMany.replace('{n}', String(n)),
              )
              .replace('{price}', formatEuros(Math.round(club.price * 100), lang))}
          </Typography>
          {/* Their own checkout, with their email filled in; `join_url` only says the café is taking members. */}
          <JoinClubButton club={club} />
        </>
      )}
    </Box>
  );
}

/**
 * Adds the pass to Apple Wallet: the signed `.pkpass` from /api/account/club/wallet, which Safari hands straight to
 * Wallet. Only on Apple devices (iPhone, iPad, Mac), where Wallet is; elsewhere the file would just download.
 */
function AddToWallet({ lang, label }: { lang: string; label: string }) {
  const [apple, setApple] = useState(false);
  useEffect(() => {
    setApple(/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent));
  }, []);
  if (!apple) return null;
  return (
    <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}>
      <Button
        href={`/api/account/club/wallet?lang=${lang}`}
        data-testid="club-add-to-wallet"
        startIcon={<WalletIcon />}
        sx={{
          backgroundColor: '#000000',
          color: '#FFFFFF',
          borderRadius: '12px',
          px: 3,
          py: 1.25,
          fontWeight: 600,
          textTransform: 'none',
          '&:hover': { backgroundColor: '#1F1F1F' },
        }}
      >
        {label}
      </Button>
    </Box>
  );
}

/** The member's email on their pass, large and never cut off, however long the address. */
function PassEmail({ email, sx }: { email: string; sx?: object }) {
  return (
    <Typography
      data-testid="club-pass-email"
      sx={{ fontSize: { xs: '1.0625rem', md: '1.1875rem' }, fontWeight: 600, overflowWrap: 'anywhere', lineHeight: 1.3, ...sx }}
    >
      {email}
    </Typography>
  );
}

/**
 * Square's page to pay the month that's owed (the one Square emails them), which takes another card too; without
 * one, where to find it.
 */
function PayAgain({ url, label, testId }: { url: string | null; label: string; testId: string }) {
  const { t } = useLanguage();
  if (!url) return <Typography sx={{ color: brand.ink70, mt: 2 }}>{t.account.clubPayByEmail}</Typography>;
  return (
    <Button variant="contained" size="large" href={url} data-testid={testId} sx={{ mt: 3 }}>
      {label}
    </Button>
  );
}

function Status({ ready, text }: { ready: boolean; text: string }) {
  return (
    <Typography
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        fontWeight: 500,
        color: ready ? brand.matchaGreenDeep : brand.ink70,
      }}
    >
      {ready && <CheckCircleOutlineRoundedIcon sx={{ fontSize: '1.2rem' }} aria-hidden />}
      {text}
    </Typography>
  );
}

/**
 * The member code as a Code 128 barcode, black on white with quiet zones either
 * side, wide enough to scan from a phone held up at the till.
 */
export function Barcode({ value, label }: { value: string; label: string }) {
  const width = code128Modules(value).length + QUIET * 2;
  return (
    <Box
      component="svg"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${width} 50`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      sx={{ display: 'block', width: '100%', maxWidth: 360, minWidth: 220, height: 96, mx: 'auto', backgroundColor: '#FFFFFF' }}
    >
      <rect width={width} height={50} fill="#FFFFFF" />
      {code128Bars(value).map(([x, w]) => (
        <rect key={x} x={x + QUIET} y={0} width={w} height={50} fill="#000000" />
      ))}
    </Box>
  );
}
