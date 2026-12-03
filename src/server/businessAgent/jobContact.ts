import 'server-only';
import type { AgentJobs } from '@/features/jobs/agentJobs';
import { getCafeDetails } from './detailsFeed';

/** Where people can apply besides the form: the café's details (the footer's), else what the jobs feed says. */
export async function jobContact(feed: AgentJobs | null) {
  const d = await getCafeDetails();
  const c = feed?.contact;
  return {
    email: d.email ?? c?.email ?? null,
    instagram: d.instagram?.handle ?? c?.instagram ?? null,
    whatsapp: d.whatsapp ?? c?.whatsapp ?? null,
    address: d.address ?? c?.address ?? null,
    mapsUrl: d.mapsUrl,
  };
}
