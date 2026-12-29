import { expect, type APIRequestContext } from "@playwright/test";

import type { OffsetMeta } from "./contract.ts";

type Method = "GET" | "POST" | "PATCH" | "DELETE";
type Query = Record<string, string | number>;

export interface Answer<Data = unknown> {
  status: number;
  headers: Record<string, string>;
  body: { data: Data; meta: OffsetMeta; error?: unknown };
}

/**
 * Calls the product API as the workspace does: through the BFF, with the login of the browser. Paths are relative to
 * `/api/bff/v0/`.
 */
export class BrowserApi {
  constructor(
    private readonly request: APIRequestContext,
    private readonly appUrl: URL,
  ) {}

  url(path: string): string {
    return new URL("/api/bff/v0/" + path, this.appUrl).href;
  }

  /** Returns any answer. `origin` replaces the origin of the application, and `null` leaves it out. */
  async send<Data = unknown>(
    method: Method,
    path: string,
    { data, params = {}, origin = this.appUrl.origin }: { data?: object; params?: Query; origin?: string | null } = {},
  ): Promise<Answer<Data>> {
    const response = await this.request.fetch(this.url(path), {
      method,
      params,
      headers: method === "GET" || origin === null ? {} : { Origin: origin },
      ...(data && { data }),
    });
    const headers = response.headers();
    // A proxy in front of the API answers with text. The scenario then fails and shows it.
    const body = await (headers["content-type"]?.includes("json") ? response.json() : response.text());

    return { status: response.status(), headers, body };
  }

  /** Reads what the server stored. Like the methods below, it fails unless the server accepts the request. */
  async get<Data = unknown>(path: string, params: Query = {}): Promise<Data> {
    return accepted(await this.send<Data>("GET", path, { params }));
  }

  async post<Data = unknown>(path: string, data: object, params: Query = {}): Promise<Data> {
    return accepted(await this.send<Data>("POST", path, { data, params }), 201);
  }

  async patch<Data = unknown>(path: string, data: object, params: Query = {}): Promise<Data> {
    return accepted(await this.send<Data>("PATCH", path, { data, params }));
  }

  async delete(path: string): Promise<void> {
    accepted(await this.send("DELETE", path));
  }
}

/** Returns the data of an answer, and fails when the answer has another status. */
export function accepted<Data>({ status, body }: Answer<Data>, expected = 200): Data {
  expect({ status, body }).toMatchObject({ status: expected, body: { success: true } });

  return body.data;
}

/** The answer of the product API to a request that it refuses. Compare it with `toMatchObject`. */
export function refusal(status: number, code?: string) {
  return { status, body: { success: false, statusCode: status, data: null, ...(code && { error: { code } }) } };
}
