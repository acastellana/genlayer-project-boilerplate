import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,

  // Turbopack is the default build pipeline in this repo.
  // WalletConnect pulls in `pino` for logging, which in turn pulls node-only deps
  // (thread-stream, etc.) that Turbopack tries to parse.
  // We don't need pino in the browser, so we alias it to a tiny shim.
  turbopack: {
    resolveAlias: {
      pino: "./lib/shims/pino.ts",
    },
  },
};

export default nextConfig;
