import { readFile } from "node:fs/promises";

import { fromOpenApi } from "@msw/source/open-api";
import { http, HttpResponse, type HttpHandler } from "msw/http";

import { createWorkspaceHandlers } from "./scenarios.ts";

export async function createApiHandlers(overrides: HttpHandler[] = []) {
  const contract = await readFile(
    new URL("../../../server/apps/web/src/main/resources/static/api/docs/openapi.yaml", import.meta.url),
    "utf8",
  );
  return [
    ...overrides,
    http.get("/health", () => HttpResponse.json({ ready: true })),
    ...createWorkspaceHandlers(),
    ...(await fromOpenApi(contract)),
  ];
}
