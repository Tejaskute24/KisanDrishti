import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const platform = (
      process.env.PLATFORM_API_URL ?? "https://kisandrishti-1.onrender.com"
    ).replace(/\/$/, "");
    const engine = process.env.ENGINE_API_URL?.replace(/\/$/, "");
    return [
      { source: "/api/platform/:path*", destination: `${platform}/:path*` },
      ...(engine
        ? [{ source: "/api/engine/:path*", destination: `${engine}/:path*` }]
        : []),
    ];
  },
};

export default nextConfig;
