/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@sitepilot/ui'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  experimental: {
    optimizePackageImports: ['@sitepilot/ui', 'lucide-react', 'recharts'],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Static files are otherwise revalidated on every visit. Fonts never change under the same name;
  // product screens change only when re-captured, so they are cached for a day and refreshed in the background.
  async headers() {
    return [
      { source: '/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/product/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
  },
};

module.exports = nextConfig;
