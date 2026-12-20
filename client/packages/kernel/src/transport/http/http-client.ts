declare const process: { env: { NODE_ENV: string } };
import { httpTraces } from "#/transport/http/trace.ts";
import ky from "ky";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type HttpResult<T> = { ok: true; value: T } | { ok: false; status: number };

interface HttpOptions<T> {
  readonly signal: AbortSignal;
  readonly schema: { parse(value: unknown): T };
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
    { signal, schema, body }: HttpMutationOptions<T>,
    cancellable = method === "GET",
  ): Promise<HttpResult<T>> {
    signal.throwIfAborted();

    const report = process.env.NODE_ENV === "production" ? undefined : httpTraces.get(signal);
    let phase = process.env.NODE_ENV === "production" ? "" : "http.dispatch";
    try {
      const url = new URL("/api/bff/v0" + path, globalThis.location.origin);

      const response = await this.#client(url, {
        method,
        ...(body === undefined ? {} : { json: body }),
        ...(cancellable ? { signal } : {}),
        // Ky prepares requests asynchronously. Check again at actual dispatch,
        // but never attach the operation signal to a mutating HTTP request.
        fetch: (request, options) => {
          signal.throwIfAborted();

          if (process.env.NODE_ENV !== "production") {
            report?.(phase);
          }

          return globalThis.fetch(request, options);
        },
      });

      if (process.env.NODE_ENV !== "production") {
        phase = "http.validation";
        report?.("http.response", response.ok ? "ok" : String(response.status));
      }
      if (!response.ok) {
        await response.text();

        return { ok: false, status: response.status };
      }

      return { ok: true, value: schema.parse(await response.json()) };
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        report?.(phase, signal.aborted ? "aborted" : "failure", error);
      }
      throw error;
    }
  }
}
