import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded';
import InstagramIcon from '@mui/icons-material/Instagram';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import type { ReactNode } from 'react';
import { brand } from '@/theme/brand';
import type { ApplyRoutes } from './agentJobs';
import type { JobsCopy } from './copy';

interface Way { id: string; icon: ReactNode; label: string; href: string; external: boolean; title?: string }

/**
 * The other ways to apply, under the form: one row of buttons, quickest first.
 * An Instagram or WhatsApp message (each already saying which job), an email,
 * or a CV at the counter. A way the café's details don't have is left out.
 */
export function HowToApply({ copy, routes }: { copy: JobsCopy; routes: ApplyRoutes }) {
  const r = copy.routes;
  const ways: Way[] = [];
  if (routes.instagram) ways.push({ id: 'instagram', icon: <InstagramIcon />, label: r.instagram, href: routes.instagram.href, external: true });
  if (routes.whatsapp) ways.push({ id: 'whatsapp', icon: <WhatsAppIcon />, label: r.whatsapp, href: routes.whatsapp.href, external: true });
  if (routes.email) ways.push({ id: 'email', icon: <MailOutlineRoundedIcon />, label: r.email, href: routes.email.href, external: false });
  if (routes.inPerson) {
    ways.push({
      id: 'in-person', icon: <StorefrontOutlinedIcon />, label: r.inPerson, external: true, title: routes.inPerson.address,
      href: routes.inPerson.mapsUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(routes.inPerson.address)}`,
    });
  }
  if (!ways.length) return null;
  return (
    <Box data-testid="apply-routes" sx={{ mt: 3, textAlign: 'center' }}>
      <Typography variant="body2" sx={{ color: brand.ink70, mb: 1.5 }}>{copy.others}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
        {ways.map((w) => (
          <Button key={w.id} data-testid={`apply-route-${w.id}`} href={w.href} variant="outlined" size="small" startIcon={w.icon}
            title={w.title} {...(w.external ? { target: '_blank', rel: 'noopener' } : {})}>
            {w.label}
          </Button>
        ))}
      </Box>
    </Box>
  );
}
