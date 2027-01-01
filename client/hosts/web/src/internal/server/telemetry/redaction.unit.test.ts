import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from "@opentelemetry/sdk-trace";
import { expect, test } from "vitest";
import { redacting } from "./redaction";
import { Features } from "../../../../../../test/tags";

test("exports request spans without queries, credentials or email addresses", { tags: [Features.Platform] }, () => {
  const exporter = new InMemorySpanExporter();

  const provider = new TracerProvider({
    spanProcessors: [new SimpleSpanProcessor({ exporter: redacting(exporter) })],
  });

  provider
    .getTracer("test")
    .startSpan("GET /api/auth/callback?code=secret-code", {
      attributes: {
        "http.target": "/api/auth/callback?code=secret-code&state=secret-state",
        "url.full": "http://web/oauth2/authorize?state=secret-state",
        "url.query": "code=secret-code",
        "http.status_code": 302,
        "http.request.header.cookie": ["sid=secret"],
        "error.message": "Bearer secret-token-1 rejected for alan@example.com",
      },
    })
    .end();

  const [span] = exporter.getFinishedSpans();
  expect(span?.name).toBe("GET /api/auth/callback");

  expect(span?.attributes).toEqual({
    "http.target": "/api/auth/callback",
    "url.full": "http://web/oauth2/authorize",
    "http.status_code": 302,
    "error.message": "Bearer [masked:token] rejected for [masked:email]",
  });

  expect(span?.spanContext().traceId).toMatch(/^[a-f0-9]{32}$/);
});
