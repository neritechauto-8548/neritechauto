import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { formats: ['image/avif', 'image/webp'] },
  turbopack: { root: process.cwd() },
  distDir: process.env.NERITECH_TRIAL_UI_TEST === 'true' ? '.next/trial-qa' : '.next',
};
export default nextConfig;
