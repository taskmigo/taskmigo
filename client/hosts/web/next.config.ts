import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import packageJson from "./package.json";

const nextConfig: NextConfig = {
  // Keep the router prefetch header visible to the session gate.
  skipProxyUrlNormalize: true,
  output: "standalone",
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  turbopack: {
    root: fileURLToPath(new URL("../..", import.meta.url)),
    rules: {
      "*.ts": {
        condition: { all: ["production", { not: "foreign" }, { content: /@taskmigo\/protocol\/debug/ }] },
        loaders: [fileURLToPath(new URL("scripts/strip-rpc-debug.cjs", import.meta.url))],
      },
    },
  },
  env: {
    TASKMIGO_BUILD_VERSION: packageJson.version,
    TASKMIGO_BUILD_REVISION: process.env["TASKMIGO_BUILD_REVISION"] ?? process.env["GITHUB_SHA"] ?? "unknown",
  },
  transpilePackages: [
    "@taskmigo/auth",
    "@taskmigo/config",
    "@taskmigo/kernel",
    "@taskmigo/language",
    "@taskmigo/protocol",
    "@taskmigo/sdk",
    "@taskmigo/sdk-react",
    "@taskmigo/shadcn",
    "@taskmigo/ui",
  ],
};

const withNextIntl = createNextIntlPlugin("./src/internal/server/i18n/request.ts");

export default withNextIntl(nextConfig);
