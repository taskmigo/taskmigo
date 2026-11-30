import type { NextConfig } from "next";
import packageJson from "./package.json";

const nextConfig: NextConfig = {
  output: "standalone",
  env: {
    TASKMIGO_BUILD_VERSION: packageJson.version,
    TASKMIGO_BUILD_REVISION: process.env.TASKMIGO_BUILD_REVISION ?? process.env.GITHUB_SHA ?? "unknown",
  },
  transpilePackages: ["@taskmigo/auth", "@taskmigo/config"],
};

export default nextConfig;
