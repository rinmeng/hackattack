// Site identity used for metadata, the share image, the sitemap and structured data.

export const SITE_NAME = 'Ultrasense';

export const SITE_TAGLINE = 'Your old phone is now a sonar.';

export const SITE_DESCRIPTION =
  'Turn old phones and laptops into camera-free home sensors for nights and trips away. ' +
  'Near-ultrasonic sonar catches movement by its Doppler shift. No audio recorded.';

export const SITE_KEYWORDS = [
  'camera-free home security',
  'privacy-first motion sensor',
  'ultrasonic sonar',
  'Doppler motion detection',
  'reuse old phone',
  'home monitoring while away',
  'vacation home security',
  'night monitoring',
  'room occupancy sensor',
];

/**
 * Absolute base URL for canonical links, Open Graph and the sitemap.
 * Set NEXT_PUBLIC_SITE_URL in production; Vercel's production domain is the fallback.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000')
).replace(/\/$/, '');

/** Source repository; the dashboard and sensors run locally, so setup starts here. */
export const REPO_URL = 'https://github.com/rinmeng/ultrasense';
