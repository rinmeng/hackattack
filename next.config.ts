import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Dev only: lets phones on the same network load the dev server's scripts when they
  // open the app by the laptop's Bonjour name (e.g. https://my-mac.local:3000). Without
  // it, pages render but never become interactive. No effect on production builds.
  allowedDevOrigins: ['*.local'],
  // `pnpm dev:demo` sets DEMO_MODE=1 to hide the Next.js dev indicator bubble on stage.
  // Compile and runtime errors still show.
  devIndicators: process.env.DEMO_MODE === '1' ? false : undefined,
  // The pages used to live under /night-watch. Keep old bookmarks and phone home-screen
  // shortcuts working. Temporary (307) so browsers don't cache it forever.
  async redirects() {
    return [
      { source: '/night-watch', destination: '/dashboard', permanent: false },
      { source: '/night-watch/sensor', destination: '/sensor', permanent: false },
    ];
  },
};

export default nextConfig;
