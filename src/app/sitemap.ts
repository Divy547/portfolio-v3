import type { MetadataRoute } from 'next';
import { getProjects, siteUrl } from '@/lib/content';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: 'monthly', priority: 1 },
    ...getProjects().filter(p => p.flagship && p.caseStudy).map(p => ({ url: `${base}/work/${p.slug}/`, changeFrequency: 'yearly' as const, priority: 0.8 })),
  ];
}
