import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname } from "node:path";

// Only installed in the synthetic loopback authorization fixture. Never use this logger on deployed traffic.
export function createNetworkLog(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  const write = (event: object) => appendFileSync(path, JSON.stringify(event) + "\n", { mode: 0o600 });

  return (request: IncomingMessage & { originalUrl?: string }, response: ServerResponse, next: () => void) => {
    const id = randomUUID();
    const started = performance.now();
    write({
      timestamp: new Date().toISOString(),
      id,
      event: "request",
      method: request.method,
      url: request.originalUrl ?? request.url,
      headers: request.rawHeaders,
    });

    const complete = (event: string) => {
      write({
        timestamp: new Date().toISOString(),
        id,
        event,
        durationMs: performance.now() - started,
        status: response.statusCode,
        headers: response.getHeaders(),
      });
    };
    response.once("finish", () => complete("response"));
    response.once("close", () => {
      if (!response.writableFinished) complete("aborted");
    });
    next();
  };
}
