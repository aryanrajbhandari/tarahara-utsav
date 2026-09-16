/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com'  },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'picsum.photos'       },
    ],
  },
  async rewrites() {
    let backendUrl = process.env.BACKEND_URL;
    if (!backendUrl && process.env.NEXT_PUBLIC_API_URL && process.env.NEXT_PUBLIC_API_URL.startsWith('http')) {
      try {
        const url = new URL(process.env.NEXT_PUBLIC_API_URL);
        backendUrl = url.origin;
      } catch (e) {}
    }
    if (!backendUrl) {
      backendUrl = 'http://localhost:8000';
    }
    return [
      {
        source:      '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
