import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

// Only installed in the synthetic loopback authorization fixture. Never use this logger on deployed traffic.
export function createNetworkLog(path) {
  mkdirSync(dirname(path), { recursive: true });
  const write = (event) => appendFileSync(path, JSON.stringify(event) + "\n", { mode: 0o600 });

  return (request, response, next) => {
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

    const complete = (event) => {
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
