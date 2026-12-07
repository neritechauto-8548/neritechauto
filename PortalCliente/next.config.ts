import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  distDir: process.env.PORTAL_E2E_ISOLATED_BUILD === 'true' ? '.next-portal-e2e' : '.next',
  typescript: {
    tsconfigPath: process.env.PORTAL_E2E_ISOLATED_BUILD === 'true' ? 'tsconfig.portal-e2e.json' : 'tsconfig.json',
  },
  turbopack: { root: process.cwd() },
};
export default nextConfig;
