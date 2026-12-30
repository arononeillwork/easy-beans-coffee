import { NextResponse } from 'next/server';
import { getMeasurementId } from '@/server/businessAgent/analyticsFeed';

/** Which Google Analytics the site counts visits with, or none (see analyticsFeed). */
export const revalidate = 300;

export async function GET() {
  return NextResponse.json({ version: 1, measurement_id: await getMeasurementId() });
}
