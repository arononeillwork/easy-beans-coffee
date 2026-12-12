import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import { captureLead, getUnsubscribeToken, recentSignupCount } from '@/server/leads/leadRepo';
import { sendOfferEmail } from '@/server/email/offerEmail';
import { upsertNewsletterSubscriber } from '@/server/square/customers';
import { sendSignupToAgent } from '@/server/businessAgent/newsletter';
import { TOPIC_KEY_RE, topicKeys } from '@/features/newsletter/agentTopics';
import { getAgentTopics } from '@/server/businessAgent/topicsFeed';

/**
 * Consent is decided here, from the form the submission came through — never
 * from the request body. The events form promises "no offers", so a client
 * cannot talk its way into offer consent by posting a different flag.
 */
const CONSENT_BY_SOURCE = {
  // The subscribe modal (popup, and the same dialog behind the launch bar) is
  // a newsletter signup with a 10% code attached, so it grants both. The
  // ticked interests narrow what actually gets sent; consent stays the coarse
  // promise honoured in code.
  first_visit_popup: { offerOptin: true, eventsOptin: true },
  newsletter_section: { offerOptin: false, eventsOptin: true },
  announcement_bar: { offerOptin: true, eventsOptin: true },
  // "Coming soon" on /shop: a marketing newsletter signup, so the same
  // consent as the popup — including the 10% code for online orders.
  shop_page: { offerOptin: true, eventsOptin: true },
} as const;

/** A new capture point must be added here, which forces a consent decision. */
const bodySchema = z.object({
  email: z.email(),
  lang: z.enum(['en', 'es']).optional(),
  source: z
    .enum(['first_visit_popup', 'newsletter_section', 'announcement_bar', 'shop_page'])
    .default('first_visit_popup'),
  // Topic keys as the Business Agent makes them. Which ones it has right now
  // is checked below, against its topics (or the site's own while it can't
  // be read), so a topic added there needs no deploy here.
  interests: z.array(z.string().regex(TOPIC_KEY_RE)).max(40).default([]),
  // Nice-to-have, kept for Square customer records later. The dialog validates
  // the same shape, so a 400 here only ever hits a client that skipped it.
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{6,20}$/)
    .optional(),
});

const RATE_LIMIT_WINDOW_MIN = 60;
const RATE_LIMIT_MAX = 5;

/** Vercel puts the client first in x-forwarded-for; the rest are proxies. */
function clientIp(request: Request): string | null {
  const forwarded = request.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  return first || request.headers.get('x-real-ip') || null;
}

export async function POST(request: Request) {
  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const ip = clientIp(request);
  const consent = CONSENT_BY_SOURCE[parsed.source];
  // Only the topics there are now, deduplicated: a popup left open while one
  // was taken off in the Business Agent still signs the visitor up, without it.
  const known = topicKeys(await getAgentTopics());
  const interests = [...new Set(parsed.interests)].filter((key) => known.includes(key));

  try {
    if (ip && (await recentSignupCount(ip, RATE_LIMIT_WINDOW_MIN)) >= RATE_LIMIT_MAX) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }

    const lead = await captureLead({
      email: parsed.email,
      source: parsed.source,
      lang: parsed.lang ?? null,
      interests,
      phone: parsed.phone ?? null,
      ip,
      userAgent: request.headers.get('user-agent'),
      ...consent,
    });

    // Only on first issue: a repeat submit returns the same code without
    // mailing the address again, which also closes the obvious abuse vector.
    if (lead.codeIssuedNow && lead.offerCode) {
      const token = await getUnsubscribeToken(lead.leadId);
      if (token) {
        await sendOfferEmail({
          to: parsed.email,
          code: lead.offerCode,
          lang: parsed.lang ?? 'es',
          unsubscribeToken: token,
        });
      }
    }

    // After the response is sent: into the Business Agent (the café's
    // customers, with the ticked topics as tags), then mirrored into Square's
    // Customer Directory. The agent goes first because it also reads Square's
    // customers: this way it has them as from the website, not from Square.
    // Supabase already holds the signup, so either being down costs nothing
    // but a log line — never a failed signup.
    after(async () => {
      await sendSignupToAgent({
        email: parsed.email,
        interests,
        phone: parsed.phone ?? null,
        lang: parsed.lang ?? null,
        place: parsed.source,
        visitorIp: ip,
      });
      await upsertNewsletterSubscriber({ email: parsed.email, phone: parsed.phone ?? null }).catch(
        (err) => console.error('square subscriber sync failed', err),
      );
    });

    // The code goes back to the client so the popup can show it immediately —
    // the email is the durable copy, not the only one.
    return NextResponse.json({ ok: true, offerCode: consent.offerOptin ? lead.offerCode : null });
  } catch (err) {
    console.error('lead capture failed', err);
    return NextResponse.json({ error: 'storage_failed' }, { status: 500 });
  }
}
