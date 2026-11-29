import type { MetadataRoute } from 'next';

import { SITE_URL } from '@/config/site';

// Only public marketing pages. The dashboard and sensor are app pages marked noindex.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, changeFrequency: 'monthly', priority: 1 }];
}
