/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Identifica el deploy (lo usa el service worker para renovar su caché).
  env: { NEXT_PUBLIC_VERSION: (process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7) },
};
export default nextConfig;
