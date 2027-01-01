import { InvalidSessionError, SessionRenewalError } from "#/internal/server/auth/index.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = vi.hoisted(() => {
  const manager = {
    beginSignIn: vi.fn(),
    completeSignIn: vi.fn(),
    renew: vi.fn(),
    signOut: vi.fn(),
  };

  const attributes = { httpOnly: true, sameSite: "lax", secure: true, path: "/base", maxAge: 7200 };
  const sessions = { name: "session", attributes, read: vi.fn(), write: vi.fn() };

  const transactions = {
    read: vi.fn(),
    write: vi.fn(),
    clear: vi.fn(),
  };

  const context = { manager, sessions, transactions, returnToParameter: "next" };

  return { manager, sessions, transactions, context, getAuth: vi.fn(() => context) };
});

vi.mock("#/internal/server/auth/index.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("#/internal/server/auth/index.ts")>()),
  getAuth: auth.getAuth,
}));

import { GET as callback } from "./callback/route";
import { GET as login } from "./login/route";
import { POST as logout } from "./logout/route";
import { GET as sessionEndpoint } from "./session/route";
import { Features } from "../../../../../../test/tags";

const session = {
  user: { id: "developer", name: "Developer" },
  expiresAt: 123_456,
  authorizationState: "opaque",
};

const reference = "3f0c4a52-7a1e-4d0c-9a55-0d6f0a6c0001";
const transaction = { state: "state", returnTo: "/overview" };

function request(path: string): NextRequest {
  return new NextRequest(new URL(path, "https://app.example"));
}

beforeEach(() => {
  for (const mock of [
    auth.getAuth,
    ...Object.values(auth.manager),
    auth.sessions.read,
    auth.sessions.write,
    ...Object.values(auth.transactions),
  ]) {
    mock.mockReset();
  }

  auth.getAuth.mockReturnValue(auth.context);
  auth.manager.renew.mockResolvedValue(session);
  auth.manager.signOut.mockResolvedValue(new URL("https://auth.example/logout"));
});

describe("login route", { tags: [Features.Authentication] }, () => {
  test("redirects to authorization and persists the transaction", async () => {
    auth.manager.beginSignIn.mockResolvedValue({
      redirectTo: new URL("https://auth.example/authorize"),
      transaction,
    });

    const response = await login(request("/api/auth/login?next=/projects"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://auth.example/authorize");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(auth.manager.beginSignIn).toHaveBeenCalledWith("/projects");
    expect(auth.transactions.write).toHaveBeenCalledWith(response.cookies, transaction);
  });

  test.each([
    ["purpose", "prefetch"],
    ["sec-purpose", "prefetch;prerender"],
  ])("ignores speculative login requests with %s without creating a transaction", async (name, value) => {
    const response = await login(new NextRequest("https://app.example/api/auth/login", { headers: { [name]: value } }));

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("location")).toBeNull();
    expect(auth.getAuth).not.toHaveBeenCalled();
    expect(auth.manager.beginSignIn).not.toHaveBeenCalled();
    expect(auth.transactions.write).not.toHaveBeenCalled();
  });

  test("returns the stable configuration error when authorization cannot start", async () => {
    auth.manager.beginSignIn.mockRejectedValue(new Error("misconfigured"));

    const response = await login(request("/api/auth/login"));

    expect(response.status).toBe(500);

    await expect(response.json()).resolves.toEqual({
      error: "Browser authentication is not configured correctly",
    });
  });
});

describe("callback route", { tags: [Features.Authentication] }, () => {
  test("rejects missing or expired transactions and clears their cookie", async () => {
    const response = await callback(request("/api/auth/callback?code=code"));

    expect(response.status).toBe(400);

    await expect(response.json()).resolves.toEqual({
      error: "Login transaction is missing or expired",
    });

    expect(auth.transactions.clear).toHaveBeenCalledWith(response.cookies);
    expect(auth.manager.completeSignIn).not.toHaveBeenCalled();
  });

  test("completes sign-in, persists the session, and consumes the transaction", async () => {
    auth.transactions.read.mockReturnValue(transaction);

    auth.manager.completeSignIn.mockResolvedValue({
      redirectTo: new URL("https://app.example/overview"),
      reference,
    });

    auth.sessions.read.mockReturnValue("replaced");

    const requestValue = request("/api/auth/callback?code=code&state=state");

    const response = await callback(requestValue);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://app.example/overview");
    expect(auth.manager.completeSignIn).toHaveBeenCalledWith(new URL(requestValue.url), transaction, "replaced");
    expect(auth.sessions.write).toHaveBeenCalledWith(response.cookies, reference);
    expect(auth.transactions.clear).toHaveBeenCalledWith(response.cookies);
  });

  test("returns the stable validation error and consumes a failed transaction", async () => {
    auth.transactions.read.mockReturnValue(transaction);
    auth.manager.completeSignIn.mockRejectedValue(new Error("invalid callback"));

    const response = await callback(request("/api/auth/callback?code=code"));

    expect(response.status).toBe(400);

    await expect(response.json()).resolves.toEqual({
      error: "Login callback could not be validated",
    });

    expect(auth.transactions.clear).toHaveBeenCalledWith(response.cookies);
    expect(auth.sessions.write).not.toHaveBeenCalled();
  });

  test("reports a temporary failure when the login cannot be stored", async () => {
    auth.transactions.read.mockReturnValue(transaction);
    auth.manager.completeSignIn.mockRejectedValue(new SessionRenewalError("session store unavailable"));

    const response = await callback(request("/api/auth/callback?code=code"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ error: "Authentication temporarily unavailable" });
    expect(auth.sessions.write).not.toHaveBeenCalled();
  });
});

describe("logout route", { tags: [Features.Authentication] }, () => {
  test.each([undefined, reference])("signs out reference %s and clears all browser state", async (current) => {
    auth.sessions.read.mockReturnValue(current);

    const response = await logout(request("/api/auth/logout"));

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://auth.example/logout");
    expect(auth.manager.signOut).toHaveBeenCalledWith(current);
    expect(response.cookies.get("session")).toMatchObject({ value: "", maxAge: 0, path: "/base" });
    expect(auth.transactions.clear).toHaveBeenCalledWith(response.cookies);
  });

  test("does not claim a sign-out while the login stays usable", async () => {
    auth.sessions.read.mockReturnValue(reference);
    auth.manager.signOut.mockRejectedValue(new SessionRenewalError("session store unavailable"));

    const response = await logout(request("/api/auth/logout"));

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("5");
    expect(response.cookies.getAll()).toEqual([]);
  });

  test("does not hide unexpected sign-out failures", async () => {
    const failure = new Error("unexpected sign-out bug");
    auth.manager.signOut.mockRejectedValue(failure);

    await expect(logout(request("/api/auth/logout"))).rejects.toBe(failure);
  });
});

describe("session route", { tags: [Features.Authentication] }, () => {
  test("returns an uncached unauthenticated response when no login exists", async () => {
    const response = await sessionEndpoint(request("/api/auth/session"));

    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ authenticated: false });
    expect(auth.manager.renew).not.toHaveBeenCalled();
  });

  test("does not hide unexpected renewal failures", async () => {
    auth.sessions.read.mockReturnValue(reference);
    const failure = new Error("unexpected renewal bug");
    auth.manager.renew.mockRejectedValue(failure);

    await expect(sessionEndpoint(request("/api/auth/session"))).rejects.toBe(failure);
  });

  // A late response must not replace or clear the cookie of a newer login, so no outcome writes one.
  test.each([
    ["a usable login", undefined, 200, { authenticated: true, user: session.user }],
    ["an ended login", new InvalidSessionError("refresh token expired"), 200, { authenticated: false }],
    [
      "a temporary failure",
      new SessionRenewalError("provider unavailable"),
      503,
      { error: "Authentication temporarily unavailable" },
    ],
  ])("reports %s without touching cookies", async (_name, failure, status, body) => {
    auth.sessions.read.mockReturnValue(reference);
    if (failure) {
      auth.manager.renew.mockRejectedValue(failure);
    }

    const response = await sessionEndpoint(request("/api/auth/session"));

    expect(auth.manager.renew).toHaveBeenCalledWith(reference);
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual(body);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
