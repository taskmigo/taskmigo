import {
  AuthNavigation,
  DefaultAuthManager,
  InvalidSessionError,
  SessionRenewalError,
  type AuthorizationClient,
  type RenewalOutcome,
  type Session,
} from "@taskmigo/auth";
import { RedisConnection, RedisLocks } from "@taskmigo/redis";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, inject, test, vi } from "vitest";

import { SessionBrowserApiAuthorizer } from "../bff/auth/session-authorizer";
import { BrowserApiProxy } from "../bff/proxy";
import { redisRenewalLock } from "./renewal-lock";
import { RedisSessionStore } from "./session-store";
import { Features } from "../../../../../../test/tags";

const skew = 30_000;
const connections: RedisConnection[] = [];

function connect(port = inject("redisPort")) {
  const connection = new RedisConnection({
    topology: { mode: "standalone", host: "127.0.0.1", port },
    tls: false,
    timeoutMilliseconds: 1000,
  });

  connections.push(connection);

  return connection;
}

function sessionWith(token: string, lifetime: number): Session {
  return { user: { id: "developer" }, expiresAt: Date.now() + lifetime, authorizationState: token };
}

/** The provider side of rotation: each refresh token is consumed once and a consumed one is refused. */
class RotatingProvider {
  current = "R0";
  rotations = 0;
  lifetime = 5 * 60_000;

  rotate(session: Session): Session {
    if (session.authorizationState !== this.current) {
      throw new InvalidSessionError("invalid_grant");
    }
    this.rotations++;
    this.current = "R" + this.rotations;

    return sessionWith(this.current, this.lifetime);
  }
}

/** One application instance: its own memory, connection, lock client and manager. */
function instance(provider: RotatingProvider, { connection = connect(), lease = 25_000 } = {}) {
  const outcomes: RenewalOutcome[] = [];

  const client = {
    renew: vi.fn(async (session: Session) => provider.rotate(session)),
    getAccessToken: (session: Session) => "access-" + session.authorizationState,
    end: async () => new URL("https://app.example/signed-out"),
  };

  const sessions = new RedisSessionStore(connection, {
    keyPrefix: "test:client",
    maxAgeSeconds: 28_800,
    secret: "01234567890123456789012345678901",
    version: "v1",
    additionalAuthenticatedData: "session",
    parse: (value) => value as Session,
  });

  const manager = new DefaultAuthManager(
    client as unknown as AuthorizationClient,
    new AuthNavigation({
      appUrl: new URL("https://app.example"),
      callbackUrl: new URL("https://app.example/callback"),
      postLogoutRedirectUrl: new URL("https://app.example/"),
      defaultReturnTo: "/",
    }),
    {
      refreshSkewMilliseconds: skew,
      sessions,
      renewalLock: redisRenewalLock(new RedisLocks(connection, "test:client"), {
        waitMilliseconds: 5000,
        leaseMilliseconds: lease,
      }),
      onRenewal: (outcome) => outcomes.push(outcome),
    },
  );

  return { client, connection, manager, outcomes, sessions };
}

/** Lets a test hold an operation at a chosen point and continue it later. */
function barrier() {
  const reached = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();

  return {
    reached: reached.promise,
    release: release.resolve,
    wait: () => {
      reached.resolve();

      return release.promise;
    },
  };
}

const storedKeys = (connection: RedisConnection) => connection.run((client) => client.keys("test:client:session:*"));

let reference: string;
let provider: RotatingProvider;

beforeEach(() => {
  reference = crypto.randomUUID();
  provider = new RotatingProvider();
});

afterEach(() => {
  for (const connection of connections.splice(0)) {
    connection.close();
  }
});

describe("renewal across instances", { tags: [Features.Authentication] }, () => {
  test("rotates once while many requests reach two instances", async () => {
    const [first, second] = [instance(provider), instance(provider)];
    await first.sessions.create(reference, sessionWith("R0", 0));

    const results = await Promise.all(
      Array.from({ length: 30 }, (_, index) => (index % 2 === 0 ? first : second).manager.authorize(reference)),
    );

    expect(new Set(results.map(({ accessToken }) => accessToken))).toEqual(new Set(["access-R1"]));
    expect(provider.rotations).toBe(1);
    const outcomes = [...first.outcomes, ...second.outcomes];
    expect(outcomes.filter((outcome) => outcome !== "shared").toSorted()).toEqual(["joined", "renewed"]);
    expect(outcomes).toHaveLength(30);
  });

  test("a late request with an old view follows every later revision", async () => {
    const [first, second] = [instance(provider), instance(provider)];
    await first.sessions.create(reference, sessionWith("R0", 0));
    provider.lifetime = 0;

    for (const revision of [1, 2, 3]) {
      provider.lifetime = revision === 3 ? 5 * 60_000 : 0;
      await (revision % 2 === 0 ? second : first).manager.renew(reference);
      await expect(second.sessions.read(reference)).resolves.toMatchObject({ revision: revision + 1 });
    }

    await expect(second.manager.authorize(reference)).resolves.toMatchObject({ accessToken: "access-R3" });
    expect(provider.rotations).toBe(3);
  });

  test("another login of the same user renews while the first is busy", async () => {
    const [first, second] = [instance(provider), instance(new RotatingProvider())];
    const other = crypto.randomUUID();
    const paused = barrier();
    await first.sessions.create(reference, sessionWith("R0", 0));
    await second.sessions.create(other, sessionWith("R0", 0));

    first.client.renew.mockImplementationOnce(async (session) => {
      await paused.wait();

      return provider.rotate(session);
    });

    const busy = first.manager.renew(reference);
    await paused.reached;
    await second.manager.renew(other);
    paused.release();
    await busy;

    expect(second.outcomes).toEqual(["renewed"]);
    expect(first.outcomes).toEqual(["renewed"]);
  });

  test("sign-out on another instance wins over a renewal in flight, and a new login is unaffected", async () => {
    const [first, second] = [instance(provider), instance(provider)];
    const next = crypto.randomUUID();
    const paused = barrier();
    await first.sessions.create(reference, sessionWith("R0", 0));

    first.client.renew.mockImplementationOnce(async (session) => {
      const successor = provider.rotate(session);
      await paused.wait();

      return successor;
    });

    const renewal = first.manager.renew(reference);
    await paused.reached;
    await second.manager.signOut(reference);
    await second.sessions.create(next, sessionWith("next-login", 60_000));
    paused.release();

    await expect(renewal).rejects.toBeInstanceOf(InvalidSessionError);
    await expect(first.manager.currentSession(reference)).resolves.toBeUndefined();
    await expect(first.manager.authorize(next)).resolves.toMatchObject({ accessToken: "access-next-login" });
  });
});

describe("failures", { tags: [Features.Authentication] }, () => {
  test("an instance paused beyond its lease cannot undo its successor's renewal", async () => {
    const [stale, successor] = [instance(provider, { lease: 100 }), instance(provider)];
    const paused = barrier();
    await stale.sessions.create(reference, sessionWith("R0", 0));

    stale.client.renew.mockImplementationOnce(async (session) => {
      await paused.wait();

      return provider.rotate(session);
    });

    const late = stale.manager.authorize(reference);
    await paused.reached;
    await successor.manager.renew(reference);
    paused.release();

    await expect(late).resolves.toMatchObject({ accessToken: "access-R1" });
    expect(stale.outcomes).toEqual(["superseded"]);
    expect(provider.rotations).toBe(1);
  });

  test("a failed API forward keeps the successor for the next request on any instance", async () => {
    const [first, second] = [instance(provider), instance(provider)];
    await first.sessions.create(reference, sessionWith("R0", 0));

    const proxy = new BrowserApiProxy(
      { allows: () => true, resolveBackendUrl: () => new URL("http://backend/") },
      new SessionBrowserApiAuthorizer(first.manager, { read: () => reference }),
      { forward: async (): Promise<NextResponse | undefined> => undefined },
    );

    const response = await proxy.handle(new NextRequest("https://app.example/api/bff/v0/users"), {
      params: Promise.resolve({ path: ["v0", "users"] }),
    });

    expect(response.status).toBe(502);
    await expect(second.manager.authorize(reference)).resolves.toMatchObject({ accessToken: "access-R1" });
    expect(provider.rotations).toBe(1);
  });

  test("a short Redis outage after the rotation does not lose the successor", async () => {
    const [first, second] = [instance(provider), instance(provider)];
    await first.sessions.create(reference, sessionWith("R0", 0));

    first.client.renew.mockImplementationOnce(async (session) => {
      const successor = provider.rotate(session);
      // Longer than one command timeout, so the first attempt to store the successor has an unknown result.
      await second.connection.run((client) => client.sendCommand(["CLIENT", "PAUSE", "1300", "ALL"]));

      return successor;
    });

    await expect(first.manager.authorize(reference)).resolves.toMatchObject({ accessToken: "access-R1" });
    await expect(second.sessions.read(reference)).resolves.toMatchObject({ revision: 2 });
    expect(first.outcomes).toEqual(["renewed"]);
  });

  test("a holder that dies after the rotation leads to one refused attempt and a new sign-in", async () => {
    const [dying, survivor] = [instance(provider, { lease: 300 }), instance(provider)];
    await dying.sessions.create(reference, sessionWith("R0", 0));

    dying.client.renew.mockImplementationOnce(async (session) => {
      const successor = provider.rotate(session);
      dying.connection.close();

      return successor;
    });

    await expect(dying.manager.renew(reference)).rejects.not.toBeInstanceOf(InvalidSessionError);
    await expect(survivor.manager.renew(reference)).rejects.toBeInstanceOf(InvalidSessionError);
    await expect(survivor.manager.renew(reference)).rejects.toBeInstanceOf(InvalidSessionError);

    expect(dying.outcomes).toEqual(["unconfirmed"]);
    expect(survivor.outcomes).toEqual(["rejected"]);
    expect(survivor.client.renew).toHaveBeenCalledOnce();
  });

  test("never refreshes without Redis and keeps the login", async () => {
    const isolated = instance(provider, { connection: connect(1) });

    const renewal = isolated.manager.renew(reference);

    await expect(renewal).rejects.toBeInstanceOf(SessionRenewalError);
    await expect(renewal).rejects.not.toBeInstanceOf(InvalidSessionError);
    expect(provider.rotations).toBe(0);
  });
});

describe("RedisSessionStore", { tags: [Features.Authentication] }, () => {
  beforeEach(async () => {
    await connect().run((client) => client.flushAll());
  });

  test("stores neither tokens nor the browser's reference in readable form", async () => {
    const { connection, sessions } = instance(provider);
    await sessions.create(reference, sessionWith("secret-token", 60_000));

    const [key] = await storedKeys(connection);
    const record = await connection.run((client) => client.hGetAll(key!));

    expect(key).toMatch(/^test:client:session:[0-9a-f]{64}$/);
    expect(JSON.stringify([key, record])).not.toMatch(new RegExp(`secret-token|developer|${reference}`));
  });

  test("renewal does not extend the lifetime of the login", async () => {
    const { connection, manager, sessions } = instance(provider);
    await sessions.create(reference, sessionWith("R0", 0));
    const [key] = await storedKeys(connection);
    await connection.run((client) => client.expire(key!, 100));

    await manager.renew(reference);

    expect(await connection.run((client) => client.ttl(key!))).toBeLessThanOrEqual(100);
    expect(await connection.run((client) => client.ttl(key!))).toBeGreaterThan(0);
  });

  test("does not open a record copied from another login or rolled back to another revision", async () => {
    const { connection, sessions } = instance(provider);
    const other = crypto.randomUUID();
    await sessions.create(reference, sessionWith("R0", 60_000));
    const [source] = await storedKeys(connection);
    await sessions.create(other, sessionWith("other", 60_000));
    const allKeys = await storedKeys(connection);
    const target = allKeys.find((key) => key !== source);

    await connection.run((client) => client.copy(source!, target!, { REPLACE: true }));
    await expect(sessions.read(other)).resolves.toBeUndefined();

    await connection.run((client) => client.hSet(source!, "revision", "7"));
    await expect(sessions.read(reference)).resolves.toBeUndefined();
  });
});
