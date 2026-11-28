import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // the Go API and the concierge used to have their own pages; they are now parts of Rasta
  async redirects() {
    return [
      { source: '/projects/khoj-api', destination: '/projects/rasta#khoj-api', permanent: true },
      { source: '/projects/taste-concierge', destination: '/projects/rasta#taste-concierge', permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'imagekit.io',
      },
      {
        protocol: 'https',
        hostname: 'i.pinimg.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.dribbble.com',
      },
      {
        protocol: 'https',
        hostname: 'i.postimg.cc',
      },
      {
        protocol: 'https',
        hostname: 'images-na.ssl-images-amazon.com',
      },
    ],
  },
};

export default nextConfig;
