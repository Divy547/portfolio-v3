// Temporary route installed by scripts/capture-hero.mjs as src/app/hero-capture/page.tsx (then removed).
import type { Metadata } from 'next';
import { getSite, wallColors } from '@/lib/content';
import { CaptureClient } from '@/capture/CaptureClient';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function HeroCapturePage() {
  const site = getSite();
  return <CaptureClient colors={wallColors(site.tokens)} />;
}
