import { describe, expect, test, vi } from "vitest";

import {
  AuthNavigation,
  DefaultAuthManager,
  InvalidSessionError,
  SessionRenewalError,
  type AuthorizationClient,
  type RenewalLock,
  type RenewalOutcome,
  type Session,
  type SessionStore,
  type StoredSession,
} from "./core";
import { Features } from "../../../test/tags";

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
    defaultReturnTo: "/overview",
    ...options,
  });
}

class MemorySessionStore implements SessionStore {
  readonly stored = new Map<string, StoredSession>();

  readonly create = vi.fn(async (reference: string, session: Session) => {
    this.stored.set(reference, { session, revision: 1 });
  });
  readonly read = vi.fn(async (reference: string) => this.stored.get(reference));
  readonly replace = vi.fn(async (reference: string, previous: StoredSession, session: Session) => {
    if (this.stored.get(reference)?.revision !== previous.revision) {
      return false;
    }
    this.stored.set(reference, { session, revision: previous.revision + 1 });

    return true;
  });
  readonly remove = vi.fn(async (reference: string, unchanged?: StoredSession) => {
    if (!unchanged || this.stored.get(reference)?.revision === unchanged.revision) {
      this.stored.delete(reference);
    }
  });
}

/** Excludes renewals of every manager that shares it, as the distributed lock does across instances. */
function sharedLock(): RenewalLock {
  let tail: Promise<unknown> = Promise.resolve();

  return (_reference, renewal) => {
    const result = tail.then(renewal);
    tail = result.catch(() => {});

    return result;
  };
}

const reference = "login";
const expired: Session = { ...activeSession, expiresAt: now + 1000 };
const renewed: Session = { ...activeSession, expiresAt: now + 2 * 60_000, authorizationState: "renewed" };

function manager({
  client = new StubAuthorizationClient(),
  sessions = new MemorySessionStore(),
  renewalLock = sharedLock(),
} = {}) {
  const outcomes: RenewalOutcome[] = [];

  return {
    client,
    sessions,
    outcomes,
    manager: new DefaultAuthManager(client, navigation(), {
      refreshSkewMilliseconds: 30_000,
      sessions,
      renewalLock,
      onRenewal: (outcome) => outcomes.push(outcome),
      clock: () => now,
    }),
  };
}

describe("AuthNavigation", { tags: [Features.Authentication] }, () => {
  test("canonicalizes same-origin local targets and preserves query/hash", () => {
    const target = navigation();

    expect(target.resolveReturnTo("/projects?mine=true#active")).toBe("/projects?mine=true#active");
    expect(target.returnToUrl("/projects?mine=true#active").href).toBe("https://app.example/projects?mine=true#active");
  });

  test.each([undefined, "", "projects", "https://attacker.example/path", "//attacker.example/path"])(
    "falls back for unsafe return target %s",
    { meta: { testcase: ["WORKSPACE-TC-0004:ulGBoSn3"] } },
    (candidate) => {
      expect(navigation().resolveReturnTo(candidate)).toBe("/overview");
    },
  );

  test("falls back for a null return target", () => {
    const candidate = JSON.parse("null") as Parameters<AuthNavigation["resolveReturnTo"]>[0];
    expect(navigation().resolveReturnTo(candidate)).toBe("/overview");
  });

  test("rejects backslash and malformed authority redirects", () => {
    const target = navigation();
    expect(target.resolveReturnTo(String.raw`/\\attacker.example/path`)).toBe("/overview");
    expect(target.resolveReturnTo("//[invalid")).toBe("/overview");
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

describe("[#863] a return address through the whole sign-in", { tags: [Features.Authentication] }, () => {
  const application = new URL("https://app.example.test/");

  async function signIn(returnTo: string) {
    const subject = new DefaultAuthManager(
      new StubAuthorizationClient(),
      new AuthNavigation({
        appUrl: application,
        callbackUrl: new URL("/api/auth/callback", application),
        postLogoutRedirectUrl: application,
        defaultReturnTo: "/overview",
      }),
      { refreshSkewMilliseconds: 30_000, sessions: new MemorySessionStore(), renewalLock: sharedLock() },
    );

    const { transaction } = await subject.beginSignIn(returnTo);
    const { redirectTo } = await subject.completeSignIn(new URL("/api/auth/callback", application), transaction);

    return { kept: transaction.returnTo, redirectTo };
  }

  test.for([
    "/.//evil.example/path",
    "/%2e%2e//evil.example",
    "/.//app.example.test/.//evil.example",
    String.raw`/.\\app.example.test/.\\evil.example`,
  ])(
    "does not follow the site that dot segments hide in %s",
    { meta: { testcase: ["WORKSPACE-TC-0363:khzj-qvj"] } },
    async (address) => {
      const { kept, redirectTo } = await signIn(address);

      expect(redirectTo.origin).toBe(application.origin);
      expect(kept).not.toMatch(/^\/\//);
    },
  );

  test.for(["/.//", "/.//[", "/.//app.example.test/.//"])(
    "signs in when %s names no page",
    { meta: { testcase: ["WORKSPACE-TC-0364:rt3bwbPi"] } },
    async (address) => {
      const { redirectTo } = await signIn(address);

      expect(redirectTo.origin).toBe(application.origin);
    },
  );

  test.for(["/overview?from=//evil.example", "/overview#//evil.example", "/org/acme//tickets"])(
    "returns to %s as asked",
    { meta: { testcase: ["WORKSPACE-TC-0365:ZEN3rnqw"] } },
    async (address) => {
      const { redirectTo } = await signIn(address);

      expect(redirectTo.href).toBe(`https://app.example.test${address}`);
    },
  );
});

describe("DefaultAuthManager", { tags: [Features.Authentication] }, () => {
  test("begins sign-in with the configured callback and normalized return target", async () => {
    const { client, manager: auth } = manager();

    await expect(auth.beginSignIn("/projects?mine=true")).resolves.toEqual({
      redirectTo: new URL("https://auth.example/authorize"),
      transaction: { state: "transaction", returnTo: "/projects?mine=true" },
    });

    expect(client.begin).toHaveBeenCalledWith(new URL("https://app.example/oauth/callback"));
  });

  test("completes sign-in behind a reverse proxy and stores the session under a new reference", async () => {
    const { client, sessions, manager: auth } = manager();
    sessions.stored.set("replaced", { session: activeSession, revision: 3 });
    const callback = new URL("http://internal-client:3000/oauth/callback?code=code&state=state");
    const transaction = { state: "opaque", returnTo: "/projects" };

    const first = await auth.completeSignIn(callback, transaction);
    const second = await auth.completeSignIn(callback, transaction, "replaced");

    expect(first.redirectTo).toEqual(new URL("https://app.example/projects"));
    expect(second.reference).not.toBe(first.reference);
    expect([...sessions.stored.keys()]).toEqual([first.reference, second.reference]);
    await expect(auth.currentSession(first.reference)).resolves.toEqual(activeSession);

    expect(client.complete).toHaveBeenCalledWith(
      new URL("https://app.example/oauth/callback?code=code&state=state"),
      "opaque",
    );
  });

  test("does not renew a session outside the refresh window", async () => {
    const { client, sessions, manager: auth } = manager();
    await sessions.create(reference, activeSession);

    await expect(auth.renew(reference)).resolves.toBe(activeSession);
    expect(client.renew).not.toHaveBeenCalled();
  });

  test("uses the system clock when no clock or observer is injected", async () => {
    const client = new StubAuthorizationClient();
    const sessions = new MemorySessionStore();

    const auth = new DefaultAuthManager(client, navigation(), {
      refreshSkewMilliseconds: 0,
      sessions,
      renewalLock: sharedLock(),
    });

    await sessions.create(reference, { ...activeSession, expiresAt: Date.now() + 60_000 });
    await auth.renew(reference);
    expect(client.renew).not.toHaveBeenCalled();

    await sessions.create(reference, { ...activeSession, expiresAt: Date.now() - 1 });
    await expect(auth.renew(reference)).resolves.toBe(activeSession);
    expect(client.renew).toHaveBeenCalledOnce();
  });

  test("stores the successor before it authorizes a request with it", async () => {
    const { client, sessions, outcomes, manager: auth } = manager();
    await sessions.create(reference, expired);
    client.renew.mockResolvedValueOnce(renewed);
    client.getAccessToken.mockReturnValueOnce("renewed-access");

    await expect(auth.authorize(reference)).resolves.toEqual({ session: renewed, accessToken: "renewed-access" });

    expect(client.renew).toHaveBeenCalledWith(expired);
    expect(sessions.stored.get(reference)).toEqual({ session: renewed, revision: 2 });
    expect(outcomes).toEqual(["renewed"]);
  });

  test("reports an ended login as invalid", async () => {
    const { manager: auth } = manager();

    await expect(auth.currentSession(reference)).resolves.toBeUndefined();
    await expect(auth.renew(reference)).rejects.toBeInstanceOf(InvalidSessionError);
  });

  test("signs out locally when no login exists", async () => {
    const { client, manager: auth } = manager();

    await expect(auth.signOut()).resolves.toEqual(new URL("https://app.example/signed-out"));
    await expect(auth.signOut("ended")).resolves.toEqual(new URL("https://app.example/signed-out"));
    expect(client.end).not.toHaveBeenCalled();
  });

  test("ends the login before provider logout and tolerates a provider failure", async () => {
    const { client, sessions, manager: auth } = manager();
    await sessions.create(reference, activeSession);

    await expect(auth.signOut(reference)).resolves.toEqual(new URL("https://auth.example/logout"));
    expect(client.end).toHaveBeenCalledWith(activeSession, new URL("https://app.example/signed-out"));
    expect(sessions.stored.size).toBe(0);

    await sessions.create(reference, activeSession);
    client.end.mockRejectedValueOnce(new Error("provider unavailable"));
    await expect(auth.signOut(reference)).resolves.toEqual(new URL("https://app.example/signed-out"));
    expect(sessions.stored.size).toBe(0);
  });

  test(
    "[#563] recognizes renewal errors created by another module copy",
    { meta: { testcase: ["WORKSPACE-TC-0008:SwBKPqjy"] } },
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
});

/** Two managers model two application instances: they share the store and the lock, but no memory. */
async function twoInstances() {
  const shared = { client: new StubAuthorizationClient(), sessions: new MemorySessionStore() };
  const renewalLock = sharedLock();
  await shared.sessions.create(reference, expired);
  shared.client.renew.mockResolvedValue(renewed);

  return { ...shared, first: manager({ ...shared, renewalLock }), second: manager({ ...shared, renewalLock }) };
}

describe("concurrent renewal", { tags: [Features.Authentication] }, () => {
  test("rotates once and gives every instance the same successor", async () => {
    const { client, first, second } = await twoInstances();

    const results = await Promise.all([
      first.manager.renew(reference),
      first.manager.renew(reference),
      second.manager.renew(reference),
    ]);

    expect(results).toEqual([renewed, renewed, renewed]);
    expect(client.renew).toHaveBeenCalledOnce();
    expect([...first.outcomes, ...second.outcomes].toSorted()).toEqual(["joined", "renewed", "shared"]);
  });

  test("a request that starts after the renewal uses the stored successor", async () => {
    const { client, first, second } = await twoInstances();
    await first.manager.renew(reference);

    await expect(second.manager.renew(reference)).resolves.toBe(renewed);
    expect(client.renew).toHaveBeenCalledOnce();
  });

  test("sign-out during a renewal is final", { meta: { testcase: ["WORKSPACE-TC-0101:A1oiMPct"] } }, async () => {
    const { client, sessions, outcomes, manager: auth } = manager();
    await sessions.create(reference, expired);

    client.renew.mockImplementationOnce(async () => {
      await auth.signOut(reference);

      return renewed;
    });

    await expect(auth.renew(reference)).rejects.toBeInstanceOf(InvalidSessionError);
    expect(sessions.stored.size).toBe(0);
    expect(outcomes).toEqual(["superseded"]);
  });

  test.each([
    ["late success", async () => ({ ...renewed, authorizationState: "stale" })],
    ["late refusal", () => Promise.reject(new InvalidSessionError("refresh token was already used"))],
  ])("an owner that lost the lock cannot undo a newer revision with a %s", async (_name, settle) => {
    const { client, sessions, outcomes, manager: auth } = manager();
    await sessions.create(reference, expired);

    client.renew.mockImplementationOnce(async () => {
      sessions.stored.set(reference, { session: renewed, revision: 2 });

      return settle();
    });

    await expect(auth.renew(reference)).resolves.toBe(renewed);
    expect(sessions.stored.get(reference)).toEqual({ session: renewed, revision: 2 });
    expect(outcomes).toEqual(["superseded"]);
  });

  test.each([
    ["the provider refuses the grant", () => Promise.reject(new InvalidSessionError("refresh token expired"))],
    ["the subject changes", async () => ({ ...renewed, user: { id: "attacker" } })],
  ])("ends the login when %s", async (_name, settle) => {
    const { client, sessions, outcomes, manager: auth } = manager();
    await sessions.create(reference, expired);
    client.renew.mockImplementationOnce(settle);

    await expect(auth.renew(reference)).rejects.toBeInstanceOf(InvalidSessionError);
    expect(sessions.stored.size).toBe(0);
    expect(outcomes).toEqual(["rejected"]);
  });

  test.each(["provider", "store", "lock"])("keeps the login when the %s is unavailable", async (dependency) => {
    const failure = new Error(dependency + " unavailable");
    const client = new StubAuthorizationClient();
    const sessions = new MemorySessionStore();
    await sessions.create(reference, expired);
    if (dependency === "provider") {
      client.renew.mockRejectedValueOnce(failure);
    } else if (dependency === "store") {
      sessions.replace.mockRejectedValueOnce(failure);
    }
    const renewalLock: RenewalLock = dependency === "lock" ? () => Promise.reject(failure) : sharedLock();
    const { outcomes, manager: auth } = manager({ client, sessions, renewalLock });

    const renewal = auth.renew(reference);

    await expect(renewal).rejects.toBeInstanceOf(SessionRenewalError);
    await expect(renewal).rejects.not.toBeInstanceOf(InvalidSessionError);
    await expect(renewal).rejects.toHaveProperty("cause", failure);
    expect(sessions.stored.get(reference)).toEqual({ session: expired, revision: 1 });
    expect(outcomes).toEqual(dependency === "lock" ? [] : ["unconfirmed"]);
  });
});
