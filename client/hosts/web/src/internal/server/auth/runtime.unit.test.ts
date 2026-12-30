// @module-tag feature/authentication

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { AuthManagerOptions, Session } from "@taskmigo/auth";

const calls = vi.hoisted(() => ({
  config: vi.fn(),
  authorizationClient: vi.fn(),
  navigation: vi.fn(),
  manager: vi.fn(),
  headerCookies: vi.fn(),
  connection: vi.fn(),
  locks: vi.fn(),
  currentSession: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: calls.headerCookies }));
vi.mock("@taskmigo/config/server", () => ({ getConfig: calls.config }));

vi.mock("@taskmigo/auth/openid-client", () => ({
  OpenIdAuthorizationClient: class {
    async isActive(token: string) {
      return token === "active";
    }
    constructor(options: unknown) {
      calls.authorizationClient(options);
    }
  },
}));

vi.mock("@taskmigo/redis", () => {
  // Keeps the one record that the session store writes, so configuration can be observed through a round trip.
  const record: Record<string, string> = {};

  const client = {
    eval: async (_script: string, { arguments: [state] }: { arguments: string[] }) => {
      Object.assign(record, { revision: "1", state });
    },
    hGetAll: async () => record,
  };

  return {
    RedisConnection: class {
      constructor(options: unknown) {
        calls.connection(options);
      }
      run(command: (redis: typeof client) => Promise<unknown>) {
        return command(client);
      }
    },
    RedisLocks: class {
      constructor(_connection: unknown, keyPrefix: string) {
        calls.locks(keyPrefix);
      }
    },
  };
});

vi.mock("@taskmigo/auth", () => ({
  AuthNavigation: class {
    constructor(options: unknown) {
      calls.navigation(options);
    }
  },
  DefaultAuthManager: class {
    constructor(client: unknown, navigation: unknown, options: unknown) {
      calls.manager(client, navigation, options);
    }
    currentSession(reference: string) {
      return calls.currentSession(reference);
    }
  },
}));

const config = {
  appUrl: new URL("https://app.example"),
  apiInternalUrl: new URL("http://taskmigo-web:8080"),
  redis: {
    topology: { mode: "standalone" as const, host: "redis.example", port: 6379 },
    tls: true,
    keyPrefix: "taskmigo",
    password: "redis-secret",
  },
  auth: {
    issuer: new URL("https://auth.example"),
    clientId: "client",
    clientSecret: "client-secret",
    sessionSecret: "01234567890123456789012345678901",
    allowInsecureRequests: true,
    callbackPath: "/callback",
    postLogoutRedirectPath: "/signed-out",
    defaultReturnTo: "/overview",
    returnToParameter: "next",
    scope: "openid profile api",
    oidcStateVersion: "oidc-v2",
    refreshSkewMilliseconds: 12_345,
    sessionCookie: { name: "session", additionalAuthenticatedData: "session-aad", maxAge: 7200 },
    transactionCookie: { name: "transaction", additionalAuthenticatedData: "transaction-aad", maxAge: 300 },
    cookie: {
      version: "cookie-v3",
      attributes: { httpOnly: true, sameSite: "strict" as const, secure: true, path: "/auth" },
    },
  },
};

const session: Session = {
  user: { id: "developer", name: "Developer" },
  expiresAt: 123_456,
  authorizationState: "opaque",
};

const runtimeKey = Symbol.for("taskmigo.auth.runtime");

beforeEach(() => {
  calls.config.mockReturnValue(config);
  for (const mock of Object.values(calls)) {
    mock.mockClear();
  }
  Reflect.deleteProperty(globalThis, runtimeKey);
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, runtimeKey);
});

describe("auth runtime", () => {
  test("declaratively maps typed configuration into the auth context", async () => {
    const { createAuth } = await import("./runtime");
    const auth = createAuth(config);

    expect(auth.returnToParameter).toBe("next");
    await expect(auth.isActive("active")).resolves.toBe(true);
    expect(auth.sessions.name).toBe("session");

    expect(auth.sessions.attributes).toEqual({
      httpOnly: true,
      sameSite: "strict",
      secure: true,
      path: "/auth",
      maxAge: 7200,
    });

    expect(auth.transactions.name).toBe("transaction");
    expect(auth.transactions.attributes.maxAge).toBe(300);
    expect(Object.isFrozen(auth)).toBe(true);

    expect(calls.authorizationClient).toHaveBeenCalledWith({
      issuer: config.auth.issuer,
      clientId: "client",
      clientSecret: "client-secret",
      scope: "openid profile api",
      stateVersion: "oidc-v2",
      allowInsecureRequests: true,
    });

    expect(calls.navigation).toHaveBeenCalledWith({
      appUrl: config.appUrl,
      callbackUrl: new URL("https://app.example/callback"),
      postLogoutRedirectUrl: new URL("https://app.example/signed-out"),
      defaultReturnTo: "/overview",
    });

    expect(calls.manager).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ refreshSkewMilliseconds: 12_345 }),
    );

    expect(calls.connection).toHaveBeenCalledWith({ ...config.redis, timeoutMilliseconds: 1000 });
    expect(calls.locks).toHaveBeenCalledWith("taskmigo:client");
  });

  test("reuses the same auth context across module reloads", async () => {
    const firstModule = await import("./runtime");
    const first = firstModule.getAuth();

    vi.resetModules();
    const secondModule = await import("./runtime");
    const second = secondModule.getAuth();

    expect(second).toBe(first);
    expect(calls.config).toHaveBeenCalledTimes(1);
    expect(calls.manager).toHaveBeenCalledTimes(1);
  });

  test.each([
    [
      "a complete profile",
      {
        ...session,
        user: { id: "developer", userId: "44444444-4444-4444-8444-444444444444", name: "Developer", locale: "ja" },
      },
    ],
    ["only an identity", { ...session, user: { id: "developer" } }],
  ])("restores stored sessions with %s", async (_name, stored: Session) => {
    const { createAuth } = await import("./runtime");
    createAuth(config);
    const { sessions } = calls.manager.mock.calls[0]?.[2] as AuthManagerOptions;

    await sessions.create("login", stored);
    await expect(sessions.read("login")).resolves.toEqual({ session: stored, revision: 1 });

    await sessions.create("login", { ...stored, user: { id: "" } });
    await expect(sessions.read("login")).resolves.toBeUndefined();
  });

  test("resolves server-component sessions through the browser's sealed login reference", async () => {
    const runtimeModule = await import("./runtime");
    const auth = runtimeModule.getAuth();
    const jar = new Map<string, string>();
    const reader = { get: (name: string) => (jar.has(name) ? { value: jar.get(name)! } : undefined) };
    calls.headerCookies.mockResolvedValue(reader);
    calls.currentSession.mockResolvedValue(session);

    await expect(runtimeModule.getSession()).resolves.toBeUndefined();
    expect(calls.currentSession).not.toHaveBeenCalled();

    const reference = crypto.randomUUID();

    auth.sessions.write(
      { set: (name: string, value: string) => jar.set(name, value), delete: (name: string) => jar.delete(name) },
      reference,
    );

    await expect(runtimeModule.getSession()).resolves.toEqual(session);
    expect(calls.currentSession).toHaveBeenCalledWith(reference);
    expect(jar.get("session")).not.toContain(reference);
  });
});
