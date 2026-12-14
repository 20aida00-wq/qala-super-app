import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async rewrites() {
    const apiBase = (process.env.API_BACKEND_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiBase}/api/v1/:path*`,
      },
      {
        source: '/api/openapi.json',
        destination: `${apiBase}/api/openapi.json`,
      },
    ];
  },
};

export default nextConfig;
