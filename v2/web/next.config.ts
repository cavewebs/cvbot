import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@cvbot/db", "@cvbot/worker"],
  // pdf-parse loads pdf.js (and its worker) from disk at runtime: bundled, it can't read any PDF.
  serverExternalPackages: ["pdf-parse"],
  // Matches extractText's 10 MB cap on CV files.
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
};

export default config;
