import type { NextConfig } from "next";
import { resolve } from "node:path";

const config: NextConfig = {
  transpilePackages: ["@agencyos/core", "@agencyos/shared"],
  turbopack: { root: resolve(process.cwd(), "../..") },
  poweredByHeader: false,
  devIndicators: false,
};

export default config;
