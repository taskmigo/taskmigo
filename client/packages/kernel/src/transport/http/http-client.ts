import * as diagnostics from "@taskmigo/protocol/debug";
import ky from "ky";

declare const process: { env: { NODE_ENV: string; TASKMIGO_RPC_DIAGNOSTICS?: string } };

const rpcDebug =
  // oxlint-disable-next-line unicorn/no-null -- Turbopack retains optional calls with undefined.
  process.env.NODE_ENV === "production" && process.env.TASKMIGO_RPC_DIAGNOSTICS !== "1" ? null : diagnostics;

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type HttpResult<T> = { ok: true; value: T } | { ok: false; status: number; requestId?: string };

interface HttpOptions<T> {
  readonly signal: AbortSignal;
  readonly schema: { parse(value: unknown): T };
  /** The Organization to work in; the default Organization when it is missing. */
  readonly organizationId?: string | undefined;
  /** The Project of that Organization to work in; the Organization itself when it is missing. */
  readonly projectId?: string | undefined;
}

interface HttpMutationOptions<T> extends HttpOptions<T> {
  readonly body?: unknown;
}

/**
 * Stateless same-origin BFF transport shared by Kernel modules in one realm.
 * Cancellation is checked before dispatch for every method. GET and explicitly
 * read-only POST queries receive the operation signal after dispatch; writes do not.
 */
export class HttpClient {
  readonly #client = ky.create({
    retry: 0,
    timeout: false,
    totalTimeout: false,
    throwHttpErrors: false,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  get<T>(path: `/${string}`, options: HttpOptions<T>) {
    return this.#request("GET", path, options);
  }

  post<T>(path: `/${string}`, options: HttpMutationOptions<T>) {
    return this.#request("POST", path, options);
  }

  /** POST body transport for a read-only, non-mutating query. */
  postQuery<T>(path: `/${string}`, options: HttpMutationOptions<T>) {
    return this.#request("POST", path, options, true);
  }

  put<T>(path: `/${string}`, options: HttpMutationOptions<T>) {
    return this.#request("PUT", path, options);
  }

  patch<T>(path: `/${string}`, options: HttpMutationOptions<T>) {
    return this.#request("PATCH", path, options);
  }

  delete<T>(path: `/${string}`, options: HttpMutationOptions<T>) {
    return this.#request("DELETE", path, options);
  }

  async #request<T>(
    method: HttpMethod,
    path: `/${string}`,
    { signal, schema, organizationId, projectId, body }: HttpMutationOptions<T>,
    cancellable = method === "GET",
  ): Promise<HttpResult<T>> {
    signal.throwIfAborted();

    rpcDebug?.phase(signal, "http.dispatch");
    try {
      const url = new URL("/api/bff/v0" + path, globalThis.location.origin);
      if (organizationId) {
        url.searchParams.set("organizationId", organizationId);
      }
      if (projectId) {
        url.searchParams.set("projectId", projectId);
      }

      const response = await this.#client(url, {
        method,
        ...(body === undefined ? {} : { json: body }),
        ...(cancellable ? { signal } : {}),
        ...(rpcDebug ? { headers: rpcDebug.requestHeaders(signal) } : {}),
        // Ky prepares requests asynchronously. Check again at actual dispatch,
        // but never attach the operation signal to a mutating HTTP request.
        fetch: (request, options) => {
          signal.throwIfAborted();

          rpcDebug?.step(signal, "http.dispatch");

          return globalThis.fetch(request, options);
        },
      });

      rpcDebug?.phase(signal, "http.validation");
      rpcDebug?.step(signal, "http.response", response.ok ? "ok" : String(response.status));

      if (!response.ok) {
        await response.text();

        const requestId = response.headers.get("X-Request-Id");

        return { ok: false, status: response.status, ...(requestId && { requestId }) };
      }

      return { ok: true, value: schema.parse(await response.json()) };
    } catch (error) {
      rpcDebug?.failure(signal, signal.aborted ? "aborted" : "failure", error);

      throw error;
    }
  }
}
