// The page that opens when someone types 547 (components/Typed.tsx). Not in the sitemap, not linked, noindex.
import type { Metadata } from 'next';
import { getSite, wallThemes } from '@/lib/content';
import { Wall } from '@/components/wall/Wall';
import { WallStill } from '@/components/wall/WallStill';
import { Ember } from '@/components/Ember';

export const metadata: Metadata = { title: '547', description: 'Hello.', robots: { index: false, follow: false } };

export default function Secret() {
  const site = getSite();
  return <><Wall fixed colors={wallThemes(site)} /><Ember text={site.secret} still={<><div className="on-dark"><WallStill pic="ember" /></div><div className="on-light"><WallStill pic="ember" arg="light" /></div></>} /></>;
}
