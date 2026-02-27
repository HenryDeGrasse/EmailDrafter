/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable server components
  experimental: {
    serverComponentsExternalPackages: ['better-sqlite3'],
  },
  // Standalone output for Docker
  output: 'standalone',
  // Disable image optimization for simplicity
  images: {
    unoptimized: true,
  },
};

module.exports = nextConfig;
