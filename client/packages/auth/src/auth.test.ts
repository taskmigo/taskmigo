import { describe, expect, test, vi } from "vitest";

import {
  AuthNavigation,
  DefaultAuthManager,
  InvalidSessionError,
  SessionRenewalError,
  type AuthorizationClient,
  type Session,
} from "./core";

const now = 1_000_000;
const appUrl = new URL("https://app.example/base/");

const activeSession: Session = {
  user: { id: "developer", name: "Developer" },
  expiresAt: now + 60_000,
  authorizationState: "opaque",
};

async function beginAuthorization() {
  return { redirectTo: new URL("https://auth.example/authorize"), state: "transaction" };
}

async function completeAuthorization() {
  return activeSession;
}

async function renewAuthorization() {
  return activeSession;
}

async function endAuthorization() {
  return new URL("https://auth.example/logout");
}

function getAccessToken() {
  return "access-token";
}

class StubAuthorizationClient implements AuthorizationClient {
  readonly begin = vi.fn(beginAuthorization);
  readonly complete = vi.fn(completeAuthorization);
  readonly renew = vi.fn(renewAuthorization);
  readonly getAccessToken = vi.fn(getAccessToken);
  readonly end = vi.fn(endAuthorization);
}

function navigation(options: Partial<ConstructorParameters<typeof AuthNavigation>[0]> = {}) {
  return new AuthNavigation({
    appUrl,
    callbackUrl: new URL("/oauth/callback", appUrl),
    postLogoutRedirectUrl: new URL("/signed-out", appUrl),
    defaultReturnTo: "/account",
    ...options,
  });
}

function manager(client = new StubAuthorizationClient(), refreshSkewMilliseconds = 30_000) {
  return {
    client,
    manager: new DefaultAuthManager(client, navigation(), { refreshSkewMilliseconds, clock: () => now }),
  };
}

describe("AuthNavigation", () => {
  test("canonicalizes same-origin local targets and preserves query/hash", () => {
    const target = navigation();

    expect(target.resolveReturnTo("/projects?mine=true#active")).toBe("/projects?mine=true#active");
    expect(target.returnToUrl("/projects?mine=true#active").href).toBe("https://app.example/projects?mine=true#active");
  });

  test.each([undefined, "", "projects", "https://attacker.example/path", "//attacker.example/path"])(
    "falls back for unsafe return target %s",
    (candidate) => {
      expect(navigation().resolveReturnTo(candidate)).toBe("/account");
    },
  );

  test("falls back for a null return target", () => {
    const candidate = JSON.parse("null") as Parameters<AuthNavigation["resolveReturnTo"]>[0];
    expect(navigation().resolveReturnTo(candidate)).toBe("/account");
  });

  test("rejects backslash and malformed authority redirects", () => {
    const target = navigation();
    expect(target.resolveReturnTo(String.raw`/\\attacker.example/path`)).toBe("/account");
    expect(target.resolveReturnTo("//[invalid")).toBe("/account");
  });

  test.each([
    ["callback", { callbackUrl: new URL("https://attacker.example/callback") }, "Callback URL"],
    ["logout", { postLogoutRedirectUrl: new URL("https://attacker.example/logout") }, "Post-logout redirect URL"],
    ["default", { defaultReturnTo: "https://attacker.example" }, "Default return target"],
  ] as const)("rejects cross-origin %s configuration", (_name, options, message) => {
    expect(() => navigation(options)).toThrow(`${message} must resolve to the application origin`);
  });

  test("returns defensive URL copies", () => {
    const target = navigation();
    const callback = target.callbackUrl;
    const logout = target.postLogoutRedirectUrl;
    callback.pathname = "/tampered";
    logout.pathname = "/tampered";

    expect(target.callbackUrl.pathname).toBe("/oauth/callback");
    expect(target.postLogoutRedirectUrl.pathname).toBe("/signed-out");
  });
});

describe("DefaultAuthManager", () => {
  test("begins sign-in with the configured callback and normalized return target", async () => {
    const { client, manager: auth } = manager();

    await expect(auth.beginSignIn("/projects?mine=true")).resolves.toEqual({
      redirectTo: new URL("https://auth.example/authorize"),
      transaction: { state: "transaction", returnTo: "/projects?mine=true" },
    });

    expect(client.begin).toHaveBeenCalledWith(new URL("https://app.example/oauth/callback"));
  });

  test("completes sign-in with the configured callback origin behind a reverse proxy", async () => {
    const { client, manager: auth } = manager();
    const callback = new URL("http://internal-client:3000/oauth/callback?code=code&state=state");

    await expect(auth.completeSignIn(callback, { state: "opaque", returnTo: "/projects" })).resolves.toEqual({
      session: activeSession,
      redirectTo: new URL("https://app.example/projects"),
    });

    expect(client.complete).toHaveBeenCalledWith(
      new URL("https://app.example/oauth/callback?code=code&state=state"),
      "opaque",
    );
  });

  test("does not renew a session outside the refresh window", async () => {
    const { client, manager: auth } = manager();
    const session = { ...activeSession, expiresAt: now + 60_000 };

    await expect(auth.renew(session)).resolves.toBe(session);
    expect(client.renew).not.toHaveBeenCalled();
  });

  test("uses the system clock when no clock is injected", async () => {
    const client = new StubAuthorizationClient();
    const auth = new DefaultAuthManager(client, navigation(), { refreshSkewMilliseconds: 0 });
    const session = { ...activeSession, expiresAt: Date.now() + 60_000 };

    await expect(auth.renew(session)).resolves.toBe(session);
    expect(client.renew).not.toHaveBeenCalled();
  });

  test("renews a session inside the refresh window", async () => {
    const { client, manager: auth } = manager();
    const current = { ...activeSession, expiresAt: now + 1000 };
    const renewed = { ...activeSession, expiresAt: now + 2 * 60_000, authorizationState: "renewed" };
    client.renew.mockResolvedValueOnce(renewed);

    await expect(auth.renew(current)).resolves.toBe(renewed);
    expect(client.renew).toHaveBeenCalledWith(current);
  });

  test("authorizes with the access token from the renewed session", async () => {
    const { client, manager: auth } = manager();
    const current = { ...activeSession, expiresAt: now };
    const renewed = { ...activeSession, expiresAt: now + 2 * 60_000, authorizationState: "renewed" };
    client.renew.mockResolvedValueOnce(renewed);
    client.getAccessToken.mockReturnValueOnce("renewed-access");

    await expect(auth.authorize(current)).resolves.toEqual({
      session: renewed,
      accessToken: "renewed-access",
    });

    expect(client.getAccessToken).toHaveBeenCalledWith(renewed);
  });

  test("classifies subject changes during renewal as invalid sessions", async () => {
    const { client, manager: auth } = manager();
    const current = { ...activeSession, expiresAt: now };
    client.renew.mockResolvedValueOnce({ ...activeSession, user: { id: "attacker" } });

    const renewal = auth.renew(current);

    await expect(renewal).rejects.toBeInstanceOf(InvalidSessionError);
    await expect(renewal).rejects.toThrow("Authorization subject changed during renewal");
  });

  test("preserves renewal failures already classified by the authorization client", async () => {
    const { client, manager: auth } = manager();
    const current = { ...activeSession, expiresAt: now };
    const failure = new InvalidSessionError("refresh token expired");
    client.renew.mockRejectedValueOnce(failure);

    await expect(auth.renew(current)).rejects.toBe(failure);
  });

  test(
    "recognizes renewal errors created by another module copy",
    { meta: { issue: ["taskmigo/taskmigo#563"] } },
    () => {
      const foreign = new Error("refresh token expired");
      Object.defineProperty(foreign, Symbol.for("taskmigo.auth.SessionRenewalError"), { value: true });
      Object.defineProperty(foreign, Symbol.for("taskmigo.auth.InvalidSessionError"), { value: true });

      expect(foreign).toBeInstanceOf(InvalidSessionError);
      expect(foreign).toBeInstanceOf(SessionRenewalError);
      expect(new SessionRenewalError("transient")).not.toBeInstanceOf(InvalidSessionError);
      expect(new Error("plain")).not.toBeInstanceOf(SessionRenewalError);
    },
  );

  test("classifies non-terminal client renewal failures as transient", async () => {
    const { client, manager: auth } = manager();
    const current = { ...activeSession, expiresAt: now };
    const failure = new Error("provider unavailable");
    client.renew.mockRejectedValueOnce(failure);

    const renewal = auth.renew(current);

    await expect(renewal).rejects.toBeInstanceOf(SessionRenewalError);
    await expect(renewal).rejects.toHaveProperty("cause", failure);
    await expect(renewal).rejects.not.toBeInstanceOf(InvalidSessionError);
  });

  test("signs out locally when no session exists", async () => {
    const { client, manager: auth } = manager();

    await expect(auth.signOut()).resolves.toEqual(new URL("https://app.example/signed-out"));
    expect(client.end).not.toHaveBeenCalled();
  });

  test("delegates provider logout and falls back to local logout on provider failure", async () => {
    const { client, manager: auth } = manager();

    await expect(auth.signOut(activeSession)).resolves.toEqual(new URL("https://auth.example/logout"));
    expect(client.end).toHaveBeenCalledWith(activeSession, new URL("https://app.example/signed-out"));

    client.end.mockRejectedValueOnce(new Error("provider unavailable"));
    await expect(auth.signOut(activeSession)).resolves.toEqual(new URL("https://app.example/signed-out"));
  });
});

test("shares a rotating grant only while renewal is in flight", async () => {
  const { client, manager: auth } = manager();
  const expired = { ...activeSession, expiresAt: now };
  client.renew.mockResolvedValue(activeSession);
  await Promise.all([auth.renew(expired), auth.authorize({ ...expired })]);
  expect(client.renew).toHaveBeenCalledOnce();
  await auth.renew(expired);
  expect(client.renew).toHaveBeenCalledTimes(2);
});
