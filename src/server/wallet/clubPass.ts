import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PKPass } from 'passkit-generator';
import type { AccountClub } from '@/features/account/types';
import { getSiteUrl } from '@/server/env';

/**
 * The coffee club pass for Apple Wallet: the same member code as the barcode on
 * the account page, so the team scans it at the till just the same.
 *
 * Square has no wallet pass for subscriptions (only for its gift cards), so the
 * site signs its own with the café's Apple Pass Type ID certificate. Without the
 * APPLE_WALLET_* settings there is no pass and the account page shows no button.
 */

/** A PEM pasted as-is, or base64 of it (easier to keep on one line in Vercel). */
function pem(name: string): string | undefined {
  const value = process.env[name]?.trim();
  if (!value) return undefined;
  return value.startsWith('-----BEGIN') ? value.replace(/\\n/g, '\n') : Buffer.from(value, 'base64').toString('utf8');
}

function walletEnv() {
  const passTypeIdentifier = process.env.APPLE_WALLET_PASS_TYPE_ID?.trim();
  const teamIdentifier = process.env.APPLE_WALLET_TEAM_ID?.trim();
  const signerCert = pem('APPLE_WALLET_CERT');
  const signerKey = pem('APPLE_WALLET_KEY');
  const wwdr = pem('APPLE_WALLET_WWDR');
  if (!passTypeIdentifier || !teamIdentifier || !signerCert || !signerKey || !wwdr) return null;
  return {
    passTypeIdentifier,
    teamIdentifier,
    certificates: {
      signerCert,
      signerKey,
      wwdr,
      signerKeyPassphrase: process.env.APPLE_WALLET_KEY_PASSPHRASE?.trim() || undefined,
    },
  };
}

export function isAppleWalletConfigured(): boolean {
  return walletEnv() !== null;
}

/** The pass can be had: a member, with a code, nothing owed. */
export function walletPassFor(club: AccountClub | null): { code: string; endsOn: string | null } | null {
  const pass = club?.pass;
  if (!pass?.card_code || pass.standing === 'payment_failed') return null;
  return { code: pass.card_code, endsOn: pass.standing === 'ending' ? pass.ends_on : null };
}

const LABELS = {
  en: {
    member: 'Member',
    email: 'Email',
    code: 'Member code',
    howTitle: 'At the counter',
    how: 'Show this pass when you order. The team scans the barcode to give you your club coffee.',
    accountTitle: 'Your account',
  },
  es: {
    member: 'Socio',
    email: 'Email',
    code: 'Código de socio',
    howTitle: 'En la barra',
    how: 'Enseña este pase al pedir. El equipo escanea el código de barras para darte tu café del club.',
    accountTitle: 'Tu cuenta',
  },
} as const;

const grouped = (code: string) => (code.length > 4 ? `${code.slice(0, 4)} ${code.slice(4)}` : code);

/**
 * Wallet's icon (lock screen and notifications), the site's own. No logo image: the logo is black on white, a box on
 * the pink, so the club name stands in as `logoText`. Bundled with the route: see next.config.ts.
 */
async function images(): Promise<Record<string, Buffer>> {
  const icon = await readFile(path.join(process.cwd(), 'public', 'icon-192.png'));
  return { 'icon.png': icon, 'icon@2x.png': icon, 'icon@3x.png': icon };
}

export async function buildClubPass(input: {
  clubName: string;
  code: string;
  endsOn: string | null;
  name: string | null;
  email: string;
  lang: 'es' | 'en';
}): Promise<Buffer> {
  const env = walletEnv();
  if (!env) throw new Error('Apple Wallet is not configured');
  const t = LABELS[input.lang];
  const account = `${getSiteUrl().replace(/\/+$/, '')}/${input.lang}/account`;

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: env.passTypeIdentifier,
    teamIdentifier: env.teamIdentifier,
    // One pass per member code: adding it again replaces the one in Wallet.
    serialNumber: `club-${input.code}`,
    organizationName: 'Easy Beans Coffee',
    description: input.clubName,
    logoText: input.clubName,
    // Brand Edition 01: Rose Pink, ink text.
    backgroundColor: 'rgb(247, 155, 164)',
    foregroundColor: 'rgb(26, 26, 26)',
    labelColor: 'rgb(26, 26, 26)',
    // A membership is personal.
    sharingProhibited: true,
    ...(input.endsOn ? { expirationDate: `${input.endsOn}T23:59:59+01:00` } : {}),
    storeCard: {
      primaryFields: [{ key: 'member', label: t.member, value: input.name ?? input.email }],
      secondaryFields: [{ key: 'email', label: t.email, value: input.email }],
      auxiliaryFields: [{ key: 'code', label: t.code, value: grouped(input.code) }],
      backFields: [
        { key: 'how', label: t.howTitle, value: t.how },
        { key: 'account', label: t.accountTitle, value: account, attributedValue: `<a href="${account}">${account}</a>` },
      ],
    },
    // Code 128 like the account page; the QR code is the fallback for Apple Watch, which can't show Code 128.
    barcodes: [
      { format: 'PKBarcodeFormatCode128', message: input.code, messageEncoding: 'iso-8859-1', altText: grouped(input.code) },
      { format: 'PKBarcodeFormatQR', message: input.code, messageEncoding: 'iso-8859-1', altText: grouped(input.code) },
    ],
  };

  const pass = new PKPass(
    { 'pass.json': Buffer.from(JSON.stringify(passJson)), ...(await images()) },
    env.certificates,
  );
  return pass.getAsBuffer();
}
