import { describe, expect, test } from "vitest";
import { ZodError } from "zod";

import { getConfig, parseConfig } from "./server";
import { Features } from "../../../test/tags";

const validEnvironment = {
  TM_BROWSER_HOST_NAME: "https://app.example",
  TASKMIGO_API_INTERNAL_URL: "http://taskmigo-web:8080",
  TASKMIGO_REDIS_MODE: "standalone",
  TASKMIGO_REDIS_HOST: "redis.example",
  TASKMIGO_REDIS_PORT: "6380",
  TASKMIGO_REDIS_TLS: "true",
  TASKMIGO_REDIS_KEY_PREFIX: "taskmigo-production",
  TASKMIGO_AUTH_ISSUER: "https://auth.example",
  TASKMIGO_AUTH_CLIENT_ID: "browser-client",
  TASKMIGO_AUTH_CLIENT_SECRET: "client-secret",
  TASKMIGO_AUTH_SESSION_SECRET: "01234567890123456789012345678901",
  TASKMIGO_AUTH_ALLOW_INSECURE_REQUESTS: "false",
  TASKMIGO_AUTH_CALLBACK_PATH: "/oauth/callback",
  TASKMIGO_AUTH_POST_LOGOUT_REDIRECT_PATH: "/signed-out",
  TASKMIGO_AUTH_DEFAULT_RETURN_TO: "/overview",
  TASKMIGO_AUTH_RETURN_TO_PARAMETER: "returnTo",
  TASKMIGO_AUTH_SCOPE: "openid profile api",
  TASKMIGO_AUTH_OIDC_STATE_VERSION: "oidc-v2",
  TASKMIGO_AUTH_REFRESH_SKEW_MILLISECONDS: "15000",
  TASKMIGO_AUTH_COOKIE_VERSION: "cookie-v3",
  TASKMIGO_AUTH_COOKIE_HTTP_ONLY: "true",
  TASKMIGO_AUTH_COOKIE_SAME_SITE: "strict",
  TASKMIGO_AUTH_COOKIE_SECURE: "true",
  TASKMIGO_AUTH_COOKIE_PATH: "/auth",
  TASKMIGO_AUTH_SESSION_COOKIE_NAME: "session",
  TASKMIGO_AUTH_SESSION_COOKIE_AAD: "session-aad",
  TASKMIGO_AUTH_SESSION_MAX_AGE_SECONDS: "7200",
  TASKMIGO_AUTH_TRANSACTION_COOKIE_NAME: "transaction",
  TASKMIGO_AUTH_TRANSACTION_COOKIE_AAD: "transaction-aad",
  TASKMIGO_AUTH_TRANSACTION_MAX_AGE_SECONDS: "300",
} as const;

describe("server configuration", { tags: [Features.Platform] }, () => {
  test("maps every environment setting into immutable typed configuration", () => {
    const config = parseConfig(validEnvironment);

    expect(config).toEqual({
      appUrl: new URL("https://app.example"),
      apiInternalUrl: new URL("http://taskmigo-web:8080"),
      redis: {
        topology: { mode: "standalone", host: "redis.example", port: 6380 },
        tls: true,
        keyPrefix: "taskmigo-production",
      },
      auth: {
        issuer: new URL("https://auth.example"),
        clientId: "browser-client",
        clientSecret: "client-secret",
        sessionSecret: "01234567890123456789012345678901",
        allowInsecureRequests: false,
        callbackPath: "/oauth/callback",
        postLogoutRedirectPath: "/signed-out",
        defaultReturnTo: "/overview",
        returnToParameter: "returnTo",
        scope: "openid profile api",
        oidcStateVersion: "oidc-v2",
        refreshSkewMilliseconds: 15_000,
        sessionCookie: { name: "session", additionalAuthenticatedData: "session-aad", maxAge: 7200 },
        transactionCookie: {
          name: "transaction",
          additionalAuthenticatedData: "transaction-aad",
          maxAge: 300,
        },
        cookie: {
          version: "cookie-v3",
          attributes: { httpOnly: true, sameSite: "strict", secure: true, path: "/auth" },
        },
      },
    });

    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.auth)).toBe(true);
    expect(Object.isFrozen(config.auth.cookie)).toBe(true);
    expect(Object.isFrozen(config.auth.cookie.attributes)).toBe(true);
    expect(Object.isFrozen(config.auth.sessionCookie)).toBe(true);
    expect(Object.isFrozen(config.auth.transactionCookie)).toBe(true);
  });

  test("accepts Redis credentials and treats empty ones as absent", () => {
    const credentials = { TASKMIGO_REDIS_USERNAME: "client", TASKMIGO_REDIS_PASSWORD: "secret" };
    const empty = { TASKMIGO_REDIS_USERNAME: "", TASKMIGO_REDIS_PASSWORD: "" };

    expect(parseConfig({ ...validEnvironment, ...credentials }).redis).toMatchObject({
      username: "client",
      password: "secret",
    });

    expect(parseConfig({ ...validEnvironment, ...empty }).redis).toEqual(parseConfig(validEnvironment).redis);
  });

  test("finds Redis through Sentinels, which have their own credentials", () => {
    const environment = {
      ...validEnvironment,
      TASKMIGO_REDIS_MODE: "sentinel",
      TASKMIGO_REDIS_SENTINEL_NODES: "sentinel-0.example:26379, sentinel-1.example:26380",
      TASKMIGO_REDIS_SENTINEL_MASTER: "taskmigo",
    };

    const topology = {
      mode: "sentinel",
      master: "taskmigo",
      nodes: [
        { host: "sentinel-0.example", port: 26_379 },
        { host: "sentinel-1.example", port: 26_380 },
      ],
    };

    const secrets = { TASKMIGO_REDIS_SENTINEL_USERNAME: "watcher", TASKMIGO_REDIS_SENTINEL_PASSWORD: "secret" };

    expect(parseConfig(environment).redis.topology).toEqual(topology);

    expect(parseConfig({ ...environment, ...secrets }).redis.topology).toEqual({
      ...topology,
      username: "watcher",
      password: "secret",
    });
  });

  test.each(["", "redis.example", ":6379", "redis.example:0", "redis.example:6379,"])(
    "rejects the Sentinels %j",
    (nodes) => {
      const environment = {
        ...validEnvironment,
        TASKMIGO_REDIS_MODE: "sentinel",
        TASKMIGO_REDIS_SENTINEL_NODES: nodes,
        TASKMIGO_REDIS_SENTINEL_MASTER: "taskmigo",
      };

      expect(() => parseConfig(environment)).toThrow(ZodError);
    },
  );

  test.each(Object.keys(validEnvironment))("requires %s", (key) => {
    const environment = { ...validEnvironment } as Record<string, string>;
    delete environment[key];

    try {
      parseConfig(environment);
      throw new Error("Expected configuration parsing to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ZodError);
      expect((error as ZodError).issues.some((issue) => issue.path[0] === key)).toBe(true);
    }
  });

  test.each([
    ["TM_BROWSER_HOST_NAME", "not-a-url"],
    ["TASKMIGO_API_INTERNAL_URL", "not-a-url"],
    ["TASKMIGO_REDIS_MODE", "cluster"],
    ["TASKMIGO_REDIS_PORT", "0"],
    ["TASKMIGO_REDIS_PORT", "65536"],
    ["TASKMIGO_REDIS_TLS", "maybe"],
    ["TASKMIGO_AUTH_ISSUER", "not-a-url"],
    ["TASKMIGO_AUTH_ALLOW_INSECURE_REQUESTS", "maybe"],
    ["TASKMIGO_AUTH_COOKIE_HTTP_ONLY", "maybe"],
    ["TASKMIGO_AUTH_COOKIE_SECURE", "maybe"],
    ["TASKMIGO_AUTH_COOKIE_SAME_SITE", "invalid"],
    ["TASKMIGO_AUTH_REFRESH_SKEW_MILLISECONDS", "-1"],
    ["TASKMIGO_AUTH_REFRESH_SKEW_MILLISECONDS", "1.5"],
    ["TASKMIGO_AUTH_SESSION_MAX_AGE_SECONDS", "0"],
    ["TASKMIGO_AUTH_TRANSACTION_MAX_AGE_SECONDS", "-1"],
  ])("rejects invalid %s=%s", (key, value) => {
    expect(() => parseConfig({ ...validEnvironment, [key]: value })).toThrow(ZodError);
  });

  test("reads the current process environment without a stale module cache", () => {
    const original = process.env;
    process.env = { ...original, ...validEnvironment };

    try {
      expect(getConfig()).toEqual(parseConfig(validEnvironment));
      process.env["TASKMIGO_AUTH_CLIENT_ID"] = "changed-client";
      expect(getConfig().auth.clientId).toBe("changed-client");
    } finally {
      process.env = original;
    }
  });
});
