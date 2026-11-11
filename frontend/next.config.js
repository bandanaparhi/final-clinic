/** @type {import('next').NextConfig} */
const isVercel = Boolean(process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_ENV);
const defaultBackend = (isVercel || process.env.NODE_ENV === 'production')
  ? 'https://new-life-clinic-backend.onrender.com/api/v1'
  : 'http://127.0.0.1:8000/api/v1';

const rawApiUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.BACKEND_API_URL ||
  process.env.BACKEND_URL ||
  defaultBackend;

const sanitized = rawApiUrl.replace(/\/+$/, '');
const backendBase = sanitized.endsWith('/api/v1') ? sanitized : `${sanitized}/api/v1`;

const nextConfig = {
  reactStrictMode: true,
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendBase}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;

