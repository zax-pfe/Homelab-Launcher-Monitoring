import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Self-contained server in .next/standalone, used by the Docker image.
  output: "standalone",
  // Images are tiny pixel-art icons and avatars (16–48 px): serve them as-is,
  // resampling would only blur them and add latency.
  images: { unoptimized: true },
};

export default nextConfig;
