import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

import { FetchBrowserApiBackend } from "./backend";
import { Features } from "../../../../../../../test/tags";

const appUrl = new URL("https://app.example/");
const fetchBackend = vi.fn();
const meta = { requirement: ["AUTHORIZATION-FR-0012"] };

beforeEach(() => {
  vi.resetAllMocks();
});

const forward = (init: { method: string; body?: string }) =>
  new FetchBrowserApiBackend(appUrl, fetchBackend).forward(
    new NextRequest("https://app.example/api/bff/v0/users", init),
    new URL("http://backend/api/v0/users"),
    "access-token",
  );

describe("FetchBrowserApiBackend", { tags: [Features.Access, Features.Authentication, Features.Platform] }, () => {
  test("replaces browser credentials and sanitizes the backend response", async () => {
    fetchBackend.mockImplementationOnce(async (upstream: Request, init: RequestInit) => {
      expect(upstream.headers.get("authorization")).toBe("Bearer access-token");
      expect(upstream.headers.get("cookie")).toBeNull();
      expect(upstream.headers.get("x-forwarded-host")).toBeNull();
      expect(upstream.headers.get("x-request-id")).toBe("request-id");
      expect(upstream.headers.get("accept-encoding")).toBe("identity");
      expect(init).toEqual({ cache: "no-store", redirect: "manual" });

      return new Response('{"data":[]}', {
        status: 200,
        headers: { "Content-Type": "application/json", "Set-Cookie": "backend=secret" },
      });
    });

    const backend = new FetchBrowserApiBackend(appUrl, fetchBackend);

    const request = new NextRequest("https://app.example/api/bff/v0/users", {
      headers: {
        Authorization: "Bearer attacker-controlled",
        Cookie: "taskmigo_session=opaque",
        "X-Forwarded-Host": "attacker.example",
        "X-Request-Id": "request-id",
      },
    });

    const response = await backend.forward(request, new URL("http://backend/api/v0/users"), "access-token");

    expect(response?.status).toBe(200);
    expect(response?.headers.get("set-cookie")).toBeNull();
    expect(response?.headers.get("cache-control")).toBe("private, no-store");
  });

  test("forwards request bodies without buffering them", async () => {
    fetchBackend.mockImplementationOnce(async (upstream: Request) => {
      expect(upstream.method).toBe("POST");
      await expect(upstream.text()).resolves.toBe('{"name":"Developer"}');

      return new Response(undefined, { status: 201 });
    });

    const backend = new FetchBrowserApiBackend(appUrl, fetchBackend);

    const request = new NextRequest("https://app.example/api/bff/v0/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"name":"Developer"}',
    });

    const response = await backend.forward(request, new URL("http://backend/api/v0/users"), "access-token");

    expect(response?.status).toBe(201);
  });

  test("returns no response when the backend is unreachable", async () => {
    fetchBackend.mockRejectedValueOnce(new Error("network unavailable"));
    const backend = new FetchBrowserApiBackend(appUrl, fetchBackend);

    await expect(
      backend.forward(
        new NextRequest("https://app.example/api/bff/v0/users"),
        new URL("http://backend/api/v0/users"),
        "access-token",
      ),
    ).resolves.toBeUndefined();
  });

  describe("when a stopping backend closes the connection", () => {
    const closed = new TypeError("fetch failed", {
      cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }),
    });

    test("repeats a read once", async () => {
      fetchBackend.mockRejectedValueOnce(closed).mockResolvedValueOnce(new Response("[]"));

      const response = await forward({ method: "GET" });

      expect(response?.status).toBe(200);
      expect(fetchBackend).toHaveBeenCalledTimes(2);
    });

    test("never repeats a write", async () => {
      fetchBackend.mockRejectedValueOnce(closed);

      await expect(forward({ method: "POST", body: "{}" })).resolves.toBeUndefined();
      expect(fetchBackend).toHaveBeenCalledTimes(1);
    });
  });

  test("describes the browser request to the ACL log without cookie values", { meta }, async () => {
    fetchBackend.mockResolvedValueOnce(new Response());

    const request = new NextRequest("http://0.0.0.0:3000/api/bff/v0/users?page=2", {
      headers: {
        Cookie: "taskmigo_session=opaque; theme=dark",
        "X-Taskmigo-Cookies": "forged",
        "X-Taskmigo-Original-Url": "https://attacker.example/",
      },
    });

    await new FetchBrowserApiBackend(appUrl, fetchBackend).forward(
      request,
      new URL("http://backend/api/v0/users?page=2"),
      "access-token",
    );

    const [upstream] = fetchBackend.mock.lastCall ?? [];
    expect(upstream.headers.get("x-taskmigo-original-url")).toBe("https://app.example/api/bff/v0/users?page=2");
    expect(upstream.headers.get("x-taskmigo-cookies")).toBe("taskmigo_session=[masked:cookie]; theme=[masked:cookie]");
  });

  test("leaves out an address that could exceed the header limit of the API", { meta }, async () => {
    fetchBackend.mockResolvedValueOnce(new Response());

    const request = new NextRequest(`https://app.example/api/bff/v0/users?filterBy=${"a".repeat(3000)}`, {
      headers: { "X-Taskmigo-Original-Url": "https://attacker.example/" },
    });

    await new FetchBrowserApiBackend(appUrl, fetchBackend).forward(
      request,
      new URL("http://backend/api/v0/users"),
      "access-token",
    );

    const [upstream] = fetchBackend.mock.lastCall ?? [];
    expect(upstream.headers.has("x-taskmigo-original-url")).toBe(false);
    expect(upstream.headers.has("x-taskmigo-cookies")).toBe(false);
  });
});
