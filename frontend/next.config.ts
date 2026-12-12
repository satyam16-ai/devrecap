import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces .next/standalone: a minimal Node server for self-hosting (VPS / Docker)
  output: "standalone",
  devIndicators:false,
  // Card fonts are read from disk at runtime; make sure they ship with the standalone build
  outputFileTracingIncludes: {
    "/**/*": ["./assets/fonts/**/*", "./assets/icons/**/*"],
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'assets.leetcode.com' },
    ],
  },
};

export default nextConfig;
