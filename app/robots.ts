import type { MetadataRoute } from 'next';

import { SITE_URL } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
  return {
    // App pages (dashboard, sensor, login, admin) opt out with a noindex meta tag, which
    // crawlers can only see if they're allowed to fetch the page. Only the API is blocked.
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
