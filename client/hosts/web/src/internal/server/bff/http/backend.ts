import { type NextRequest, NextResponse } from "next/server";

import type { BrowserApiBackend } from "../proxy";

type FetchBackend = (request: Request, init: RequestInit) => Promise<Response>;

function isClosedConnection(error: unknown): boolean {
  const cause = error instanceof Error ? error.cause : undefined;

  return cause instanceof Error && "code" in cause && ["UND_ERR_SOCKET", "ECONNRESET"].includes(String(cause.code));
}

export class FetchBrowserApiBackend implements BrowserApiBackend {
  static readonly #HOP_BY_HOP_HEADERS = new Set([
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "proxy-connection",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
  ]);
  static readonly #REQUEST_HEADERS_TO_REMOVE = new Set([
    ...FetchBrowserApiBackend.#HOP_BY_HOP_HEADERS,
    "authorization",
    "content-length",
    "cookie",
    "forwarded",
    "host",
    // Outgoing instrumentation sets the trace parent; the browser's own would arrive twice.
    "traceparent",
    "tracestate",
  ]);
  static readonly #RESPONSE_HEADERS_TO_REMOVE = new Set([...FetchBrowserApiBackend.#HOP_BY_HOP_HEADERS, "set-cookie"]);
  static readonly #PRIVATE_NO_STORE = "private, no-store";

  readonly #fetch: FetchBackend;

  constructor(fetchBackend: FetchBackend) {
    this.#fetch = fetchBackend;
  }

  async forward(request: NextRequest, url: URL, accessToken: string): Promise<NextResponse | undefined> {
    try {
      return this.#toBrowserResponse(await this.#send(request, url, accessToken));
    } catch {
      return;
    }
  }

  async #send(request: NextRequest, url: URL, accessToken: string): Promise<Response> {
    const send = () =>
      this.#fetch(this.#toBackendRequest(request, url, accessToken), { cache: "no-store", redirect: "manual" });

    try {
      return await send();
    } catch (error) {
      // #594: a stopping backend may close a connection just as this process reuses it. Only a read is safe to repeat.
      if (request.method === "GET" && isClosedConnection(error)) {
        return send();
      }
      throw error;
    }
  }

  #toBackendRequest(request: NextRequest, url: URL, accessToken: string): Request {
    const upstream = new Request(url, request);
    this.#removeHeaders(upstream.headers, FetchBrowserApiBackend.#REQUEST_HEADERS_TO_REMOVE, "x-forwarded-");
    upstream.headers.set("Accept-Encoding", "identity");
    upstream.headers.set("Authorization", `Bearer ${accessToken}`);

    return upstream;
  }

  #toBrowserResponse(upstream: Response): NextResponse {
    const response = new NextResponse(upstream.body, upstream);
    this.#removeHeaders(response.headers, FetchBrowserApiBackend.#RESPONSE_HEADERS_TO_REMOVE);
    response.headers.set("Cache-Control", FetchBrowserApiBackend.#PRIVATE_NO_STORE);

    return response;
  }

  #removeHeaders(headers: Headers, blocked: ReadonlySet<string>, blockedPrefix?: string): void {
    for (const name of new Headers(headers).keys()) {
      if (blocked.has(name) || (blockedPrefix !== undefined && name.startsWith(blockedPrefix))) {
        headers.delete(name);
      }
    }
  }
}
