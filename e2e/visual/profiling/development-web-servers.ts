import type { PlaywrightTestConfig } from "@playwright/test";

type WebServer = NonNullable<Extract<PlaywrightTestConfig["webServer"], readonly unknown[]>>[number];

const webOrigin = "http://127.0.0.1:4173";

/** Swap the production standalone web server for `next dev`, which exposes development component data. */
export function developmentWebServers(servers: readonly WebServer[]): WebServer[] {
  const web = servers.filter((server) => server.url === webOrigin);
  if (web.length !== 1) throw new Error("Expected exactly one visual web server");
  return servers.map((server) =>
    server.url === webOrigin
      ? { ...server, command: "exec pnpm exec next dev --hostname 127.0.0.1 --port 4173", timeout: 120_000 }
      : server,
  );
}
