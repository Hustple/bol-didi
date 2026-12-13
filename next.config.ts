import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, so the Docker image carries
  // only what it needs to run.
  output: "standalone",
  // Cross-origin isolation lets on-phone listening (lib/voice/whisper.ts) use
  // every CPU core. "credentialless" still allows the model download from
  // Hugging Face; the app loads nothing else from other sites.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
        ],
      },
    ];
  },
};

export default nextConfig;
