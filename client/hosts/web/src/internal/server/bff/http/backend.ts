import { redactHeader } from "@taskmigo/foundation/node/redaction";
import { type NextRequest, NextResponse } from "next/server";

import type { BrowserApiBackend } from "../proxy";

type FetchBackend = (request: Request, init: RequestInit) => Promise<Response>;

function isClosedConnection(error: unknown): boolean {
  const cause = Error.isError(error) ? error.cause : undefined;

  return Error.isError(cause) && "code" in cause && ["UND_ERR_SOCKET", "ECONNRESET"].includes(String(cause.code));
}

export class FetchBrowserApiBackend implements BrowserApiBackend {
  // The ACL log shows the request as the browser sent it. The API sees neither the browser's address nor its cookies.
  static readonly #ORIGINAL_URL = "x-taskmigo-original-url";
  static readonly #COOKIES = "x-taskmigo-cookies";
  /** Leaves room below the API's limit for all headers, so a long address never makes a request fail. */
  static readonly #MAX_LOG_HEADER_LENGTH = 2048;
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
    FetchBrowserApiBackend.#ORIGINAL_URL,
    FetchBrowserApiBackend.#COOKIES,
  ]);
  static readonly #RESPONSE_HEADERS_TO_REMOVE = new Set([...FetchBrowserApiBackend.#HOP_BY_HOP_HEADERS, "set-cookie"]);
  static readonly #PRIVATE_NO_STORE = "private, no-store";

  readonly #appOrigin: string;
  readonly #fetch: FetchBackend;

  constructor(appUrl: URL, fetchBackend: FetchBackend) {
    this.#appOrigin = appUrl.origin;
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
    this.#describeBrowserRequest(request, upstream.headers);

    return upstream;
  }

  #describeBrowserRequest(request: NextRequest, headers: Headers): void {
    const cookies = request.headers.get("cookie");

    const values = {
      [FetchBrowserApiBackend.#ORIGINAL_URL]: `${this.#appOrigin}${request.nextUrl.pathname}${request.nextUrl.search}`,
      // Only the names leave this host. The values are credentials.
      [FetchBrowserApiBackend.#COOKIES]: cookies === null ? "" : redactHeader("cookie", cookies),
    };

    for (const [name, value] of Object.entries(values)) {
      if (value !== "" && value.length <= FetchBrowserApiBackend.#MAX_LOG_HEADER_LENGTH) {
        headers.set(name, value);
      }
    }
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
