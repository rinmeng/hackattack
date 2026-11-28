import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Dev only: lets phones on the same network load the dev server's scripts when they
  // open the app by the laptop's Bonjour name (e.g. https://my-mac.local:3000). Without
  // it, pages render but never become interactive. No effect on production builds.
  allowedDevOrigins: ['*.local'],
};

export default nextConfig;
