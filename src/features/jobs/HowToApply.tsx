import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded';
import InstagramIcon from '@mui/icons-material/Instagram';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import type { ReactNode } from 'react';
import { brand, radius, shadow } from '@/theme/brand';
import type { ApplyRoutes } from './agentJobs';
import { fill, type JobsCopy } from './copy';

function Route({ icon, title, body, cta, href, external, testId }: {
  icon: ReactNode; title: string; body: string; cta: string; href: string; external?: boolean; testId: string;
}) {
  return (
    <Box data-testid={testId} sx={{ bgcolor: brand.white, borderRadius: `${radius.lg}px`, boxShadow: shadow.hairline, p: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: brand.rosePinkTint, color: brand.rosePinkDeep, display: 'grid', placeItems: 'center' }}>{icon}</Box>
      <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
      <Typography variant="body2" sx={{ color: brand.ink70, flexGrow: 1, overflowWrap: 'anywhere' }}>{body}</Typography>
      <Button href={href} variant="outlined" size="small" sx={{ alignSelf: 'flex-start' }}
        {...(external ? { target: '_blank', rel: 'noopener' } : {})}>{cta}</Button>
    </Box>
  );
}

/**
 * Every way anyone can apply, side by side, quickest first: the form on this
 * page (their CV, or just their Instagram), an Instagram message, an email or
 * a WhatsApp message (each already saying which job), or a CV handed in at the
 * counter. A way the café's details don't have is left out.
 */
export function HowToApply({ copy, routes, formAnchor = '#apply' }: { copy: JobsCopy; routes: ApplyRoutes; formAnchor?: string }) {
  const r = copy.routes;
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(auto-fit, minmax(150px, 1fr))' } }}>
      <Route testId="apply-route-form" icon={<EditNoteRoundedIcon />} title={r.form.title} body={r.form.body} cta={r.form.cta} href={formAnchor} />
      {routes.instagram && <Route testId="apply-route-instagram" icon={<InstagramIcon />} title={r.instagram.title}
        body={fill(r.instagram.body, { handle: routes.instagram.handle })} cta={r.instagram.cta} href={routes.instagram.href} external />}
      {routes.email && <Route testId="apply-route-email" icon={<MailOutlineRoundedIcon />} title={r.email.title}
        body={fill(r.email.body, { email: routes.email.address })} cta={r.email.cta} href={routes.email.href} />}
      {routes.whatsapp && <Route testId="apply-route-whatsapp" icon={<WhatsAppIcon />} title={r.whatsapp.title}
        body={fill(r.whatsapp.body, { number: routes.whatsapp.number })} cta={r.whatsapp.cta} href={routes.whatsapp.href} external />}
      {routes.inPerson && <Route testId="apply-route-in-person" icon={<StorefrontOutlinedIcon />} title={r.inPerson.title}
        body={fill(r.inPerson.body, { address: routes.inPerson.address })} cta={r.inPerson.cta}
        href={routes.inPerson.mapsUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(routes.inPerson.address)}`} external />}
    </Box>
  );
}
