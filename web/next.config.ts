import type { NextConfig } from "next";

if (process.env.NODE_ENV === "production") {
  const missing = (
    ["NEXT_PUBLIC_PLATFORM_URL", "NEXT_PUBLIC_ENGINE_URL"] as const
  ).filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Missing required production env var(s): ${missing.join(", ")}`
    );
  }
}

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
