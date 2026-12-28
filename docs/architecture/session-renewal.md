---
type: Architecture
title: "Session renewal across replicas"
description: "How web and client replicas share browser logins and rotate each refresh token once."
tags:
  - authentication
  - sessions
  - redis
---

# Session renewal across replicas

## Overview

A browser login lives on the server. Its access token lasts five minutes, and each refresh token works once. Any client replica may receive any request, so several replicas can find the same login due for renewal at the same moment.

This design guarantees that one renewal rotates the grant once, that every request then uses the newest tokens, and that an outage or a late response never ends a valid login. It needs neither sticky routing nor memory shared between processes. Token validity, OAuth policy and User eligibility stay with the authorization server; [HTTP sessions](../runbooks/http-sessions.md) covers the authorization server's own sign-in session.

## Architecture

```mermaid
flowchart LR
  browser["Browser: sealed login reference"] --> client["Client replicas (BFF)"]
  client -->|"session record, renewal lock"| redis[("Redis")]
  client -->|"refresh grant"| web["Web replicas"]
  web -->|"grant lock"| redis
  web -->|"compare and replace grant"| postgres[("PostgreSQL")]
```

Edges mean communication. The two locks are separate resources with separate Redis users, so neither side can wait for a lock that the other holds.

| State                              | Authority  | What rejects a stale write                                                                    |
| ---------------------------------- | ---------- | --------------------------------------------------------------------------------------------- |
| OAuth grant and its refresh token  | PostgreSQL | The save compares the persisted token with the presented one while it holds the User row lock |
| Browser login: tokens and identity | Redis      | A script replaces the record only if its revision is unchanged                                |
| Which request renews now           | Redis lock | Nothing. A lock only avoids duplicate work                                                    |

The User credential revision is separate from the browser login record revision. Normal interactive authentication is fenced by the persisted credential revision, and an outstanding mandatory change prevents normal authentication. An internal credential replacement advances the revision, removes User-owned sessions and OAuth state, and records a sensitive audit marker in the same transaction. A proven temporary password leaves only a proof (User and credential revision) in the unauthenticated HTTP session, shared by every Web instance. It permits nothing but the mandatory change and is void at any other revision.

**A lock is never the proof of correctness.** Its lease can end while its owner is paused, and a Redis failover can lose it. Both writes above stay safe without it.

## Boundaries

- Only the Next.js server and the Spring application connect to Redis. The browser, Kernel and SDK never see a token, a lock or a Redis address.
- The cookie holds a random reference to the login, sealed with the session secret. Only a sign-in writes it and only a sign-out clears it. Other responses carry no session cookie, so their order cannot matter.
- Session records are sealed with AES-256-GCM. The seal covers the reference and revision, so a record copied or rolled back inside Redis does not open. Redis keys contain digests of identities.
- A login ends eight hours after sign-in. Renewal does not extend it.
- Two logins of the same User share nothing and never wait for each other, apart from the short User row lock that orders every authentication write with User deletion and credential replacement.

## Runtime behavior

```mermaid
sequenceDiagram
  participant A as Client replica A
  participant B as Client replica B
  participant R as Redis
  participant W as Web replica
  A->>R: Acquire renewal lock
  B->>R: Wait for the same lock
  A->>R: Read record, revision 1
  A->>W: Refresh with R0
  W->>W: Lock grant, compare R0, commit R1
  W-->>A: R1
  A->>R: Replace revision 1 with revision 2
  A->>R: Release lock
  B->>R: Acquire lock, read revision 2
  Note over B: Already fresh, so B uses R1
```

A request that starts later with an old view reads the same record, so it also uses R1. The successor is stored before any API call uses it, so a failed call cannot lose it.

| Event                                                | Result                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Lock busy for the whole wait, Redis or provider down | HTTP 503. The login is kept, and nothing is refreshed without the lock                                       |
| Owner paused beyond its lease                        | Its late result is discarded, and it uses the newer record                                                   |
| Sign-out during a renewal                            | Sign-out wins. The late successor is not stored                                                              |
| Provider answers `invalid_grant`                     | The login ends, but only if the refused revision is still current                                            |
| Redis unavailable right after a rotation             | Storing the successor is tried three times. The write is safe to repeat                                      |
| Connected Redis server turns read-only               | The first refused write opens a new connection to the same address and runs again                            |
| Client replica loses its Sentinel connection         | A new connection starts from the configured Sentinels, so servers that return at other addresses are found   |
| Redis fails between the page gate and the page       | The page redirects to itself, so the gate decides again and answers HTTP 503 if Redis is still down          |
| Owner dies between rotation and storage              | The successor is lost. The next request presents the old token once, is refused, and the user signs in again |
| Direct token request with a consumed token           | `invalid_grant`. A successor is never handed to someone who presents an old token                            |
| Web replica cannot take the grant lock               | HTTP 503 with `temporarily_unavailable`, which the client does not mistake for a refused grant               |

A page request introspects its access token. If a peer rotated the grant in between, the older token is inactive, so the page gate reads the record again before it decides that the login was revoked.

Limits are ordered so that the outer operation outlasts the inner one: a Redis command 1 s, the grant lock wait 2 s, a provider request 8 s, the renewal lock wait 10 s, the grant lease 15 s and the renewal lease 25 s. No lease is extended.

## Design decisions

- **Login records in Redis, not tokens in the cookie.** A cookie that changes with each renewal can be rolled back by a response that arrives late. A shared revision cannot.
- **A new sign-in after a lost successor.** The alternative is to accept an old token again for a grace period, which also helps a thief who replays it. [RFC 9700 section 4.14.2](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2) advises against that. The loss needs a crash within milliseconds.
- **Library lock on the server, small adapter on the client.** The web application uses Spring Integration's `RedisLockRegistry` directly. Its owner is the registry instance plus a local thread lock, which is enough because the guarded save rejects stale writes. The Node.js `redlock` package has had no stable release since 2022, so the client keeps one `SET NX PX` and one compare-and-delete script. Redlock itself would add servers without removing the need for the guarded writes.

## Source references

- Client lock: [TypeScript adapter](../../client/packages/redis/src/locks.ts)
- Grant rotation: [serialized provider](../../server/apps/web/src/main/java/io/taskmigo/web/oauth/SerializedRefreshTokenAuthenticationProvider.java) and [guarded save](../../server/apps/web/src/main/java/io/taskmigo/web/oauth/GuardedOAuth2AuthorizationService.java)
- Login renewal: [manager](../../client/packages/auth/src/core.ts) and [session store](../../client/hosts/web/src/internal/server/auth/session-store.ts)
- Fault tests: [two Web instances](../../server/apps/web/src/test/java/io/taskmigo/web/oauth/RefreshGrantConcurrencyIntegrationTest.java), [two client instances](../../client/hosts/web/src/internal/server/auth/distributed-sessions.integration.test.ts) and [deployed replicas](../../e2e/tests/resilience)
- Operation: [Redis runbook](../runbooks/redis.md)
