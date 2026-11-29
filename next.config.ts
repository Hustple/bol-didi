import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, so the Docker image carries
  // only what it needs to run.
  output: "standalone",
};

export default nextConfig;
