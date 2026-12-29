import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import packageJson from "./package.json";

const nextConfig: NextConfig = {
  // Keep the router prefetch header visible to the session gate.
  skipProxyUrlNormalize: true,
  output: "standalone",
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)) },
  env: {
    // CI-only: keeps RPC lifecycle diagnostics in the bundle for E2E tracing. Release builds never set it.
    TASKMIGO_RPC_DIAGNOSTICS: process.env["TASKMIGO_RPC_DIAGNOSTICS"] === "1" ? "1" : "",
    TASKMIGO_BUILD_VERSION: packageJson.version,
    TASKMIGO_BUILD_REVISION: process.env["TASKMIGO_BUILD_REVISION"] ?? process.env["GITHUB_SHA"] ?? "unknown",
  },
  // Former addresses of the Instance pages. Those of Organizations need a lookup, which a page under /work does.
  redirects: async () =>
    [
      ["/team/people", "/instance/users"],
      ["/team/groups", "/instance/groups"],
      ["/access/roles", "/instance/roles"],
      ["/access/rules", "/instance/access-rules"],
      ["/access/logs", "/instance/access-logs"],
      ["/system/:page", "/instance/:page"],
    ].map(([source = "", destination = ""]) => ({
      source: `${source}/:rest*`,
      destination: `${destination}/:rest*`,
      permanent: false,
    })),
  transpilePackages: [
    "@taskmigo/auth",
    "@taskmigo/config",
    "@taskmigo/kernel",
    "@taskmigo/language",
    "@taskmigo/protocol",
    "@taskmigo/redis",
    "@taskmigo/sdk",
    "@taskmigo/sdk-react",
    "@taskmigo/shadcn",
    "@taskmigo/ui",
  ],
};

const withNextIntl = createNextIntlPlugin("./src/internal/server/i18n/request.ts");

export default withNextIntl(nextConfig);
