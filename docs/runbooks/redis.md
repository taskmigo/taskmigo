---
type: Runbook
title: "Redis"
description: "What Taskmigo expects from an external Redis service, how it behaves without it, and its telemetry."
tags:
  - redis
  - sessions
  - deployment
---

# Redis

Redis is external infrastructure, like PostgreSQL. Taskmigo connects to it and does not deploy, scale or back it up. The web and client applications share browser logins and locks through it. The migration and worker applications do not use it. See [session renewal](../architecture/session-renewal.md) for the design.

## Requirements

- **Version:** Redis 8 or newer.
- **Topology:** standalone or Sentinel. Redis Cluster is not supported.
- **Memory policy:** `maxmemory-policy noeviction`. Any other policy can evict a login or a lock.
- **Capacity:** one record of a few kilobytes per login, for at most eight hours, plus short-lived locks.
- **Network:** both applications must reach every address that the Sentinels announce. TLS is optional. When it is on, both applications verify the certificate and host name of every server, Sentinels included.

## Topologies

The [deployment guide](../user-guide/deployment.md) explains the settings. Reads and writes always go to the primary, because a replica can return an outdated login.

- **`standalone`** uses one address that must lead to the primary. If the server has replicas but no Sentinel, whoever promotes a replica must move the address to it. Do not use an address that also leads to replicas.
- **`sentinel`** asks the Sentinels for the primary, at the start and after a failover.

Replication is asynchronous: a login that changed just before the primary failed signs in again.

## Environment variables

The Helm chart sets these variables. Set them yourself only when you run the applications without the chart. The client
does not start when a required variable is missing.

| Setting              | Client                                          | Web                                                |
| -------------------- | ----------------------------------------------- | -------------------------------------------------- |
| Topology             | `TASKMIGO_REDIS_MODE`                           | Follows from the variables below                   |
| Standalone address   | `TASKMIGO_REDIS_HOST`, `_PORT`                  | `TASKMIGO_REDIS_HOST`, `_PORT`                     |
| Sentinels            | `TASKMIGO_REDIS_SENTINEL_NODES`                 | `SPRING_DATA_REDIS_SENTINEL_NODES`                 |
| Name of the primary  | `TASKMIGO_REDIS_SENTINEL_MASTER`                | `SPRING_DATA_REDIS_SENTINEL_MASTER`                |
| Sentinel credentials | `TASKMIGO_REDIS_SENTINEL_USERNAME`, `_PASSWORD` | `SPRING_DATA_REDIS_SENTINEL_USERNAME`, `_PASSWORD` |
| Credentials          | `TASKMIGO_REDIS_USERNAME`, `_PASSWORD`          | `TASKMIGO_REDIS_USERNAME`, `_PASSWORD`             |
| TLS                  | `TASKMIGO_REDIS_TLS`                            | `TASKMIGO_REDIS_TLS`                               |
| Key prefix           | `TASKMIGO_REDIS_KEY_PREFIX`                     | `TASKMIGO_REDIS_KEY_PREFIX`                        |

Write the Sentinels as `host:port`, separated by commas.

## Permissions

Give each application its own user:

```text
user web on >PASSWORD ~taskmigo:web:* +@connection +eval +evalsha +get +set +pexpire +delex
user client on >PASSWORD ~taskmigo:client:* +@connection +set +get +del +eval +hset +hget +hgetall +expire
```

A protected Sentinel needs a user with `allchannels +@connection +psubscribe +sentinel|get-master-addr-by-name +sentinel|sentinels +sentinel|replicas +sentinel|master +sentinel|masters`.

The web user's `delex` needs Redis 8.4. On 8.0 to 8.3, replace it with `+unlink`. Replace `taskmigo` with the configured key prefix. Use a different prefix for each installation that shares a Redis service. The [Helm chart](../../helm/taskmigo/README.md#redis) describes the settings.

## Failure behavior

| Condition                                     | What users see                                                                                |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Redis unreachable or slower than 1 s          | Signed-in requests, sign-in and sign-out answer HTTP 503. Nobody is signed out                |
| Redis back with its data                      | Everything continues without a new sign-in                                                    |
| Connected server turns read-only              | The applications reconnect to the same address, without a restart                             |
| Primary fails with Sentinel                   | HTTP 503 until a replica is promoted, then everything continues without a restart             |
| All servers return at new addresses           | The applications find them through the configured Sentinel addresses, without a restart       |
| Redis back without its data                   | Users sign in again. This is automatic while the authorization server's own session is active |
| Wrong credentials, permissions or certificate | The same as unreachable                                                                       |

Readiness probes do not check Redis. An outage would otherwise remove every replica at once, and the replicas recover by themselves.

## Configuration problems

The applications start without Redis, so a wrong setting appears as HTTP 503 at sign-in and not as a failed deployment.

| Check                                                   | Expected                                                              |
| ------------------------------------------------------- | --------------------------------------------------------------------- |
| `redis-cli -u redis://client:PASSWORD@HOST:PORT ping`   | `PONG`. Repeat it with the user `web`                                 |
| `ACL LOG` as administrator                              | No entry for `web` or `client`. An entry names the missing permission |
| `CONFIG GET maxmemory-policy` as administrator          | `noeviction`                                                          |
| `INFO replication` at the configured standalone address | `role:master`                                                         |
| `SENTINEL GET-MASTER-ADDR-BY-NAME NAME` at a Sentinel   | An address that the web and client pods can reach                     |

Run the checks from the network of the pods. Sentinels often announce an internal address that only
their own network can reach.

## Diagnose

Metrics and spans share these names. Each has a low-cardinality `outcome`; the lock signals also have a `capability`.

| Signal                             | Source      | Outcomes                                                                             |
| ---------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `taskmigo.oauth.refresh`: duration | Web         | `rotated`, `rejected`, `superseded`, `unavailable`, `failed`                         |
| `taskmigo.session.renewal`: count  | Client      | `renewed`, `joined`, `shared`, `superseded`, `rejected`, `unconfirmed`               |
| `taskmigo.lock.acquire`: wait time | Web, client | `acquired`, `contended`, `cancelled`, `unavailable`                                  |
| `taskmigo.lock.hold`: hold time    | Web, client | `released`, `lost`, `unconfirmed`                                                    |
| `taskmigo.redis.command`: duration | Client      | `ok`, `unavailable`. The web application reports `lettuce` metrics and spans instead |

`taskmigo.session.renewal` is a span event instead of a span, and `taskmigo.redis.command` is a metric only. Each side also logs the outcome of a rotation or renewal, except the ordinary `joined` and `shared`.

| Observation                           | Meaning                                                                                  |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| `renewed` and `rotated` grow together | Normal                                                                                   |
| More `rotated` than `renewed`         | Successors are lost between the provider and Redis. Those users sign in again            |
| `joined` and `shared` are high        | Many requests met one renewal. They reused its result, in another process or in the same |
| `superseded`, or lock outcome `lost`  | A sign-out won, or a lease ended early. Frequent cases mean pauses or slow dependencies  |
| `unconfirmed`                         | The provider or Redis failed during a renewal                                            |
| `contended` or `unavailable`          | Requests answered HTTP 503                                                               |

No signal contains a token, a login reference, a Redis key or a User. Export is off by default. To turn it on, set `OTEL_EXPORTER_OTLP_ENDPOINT` for the client, and Spring Boot's `management.otlp.metrics.export` and `management.tracing.export.otlp` properties for web.

## Verify a deployment

The [resilience scenarios](../../e2e/tests/resilience) check a Kind deployment in a real browser: one renewal per login under concurrent requests, a rolling restart without a failed request, loss of a pod of each kind, a Redis outage, and the loss of a primary behind Sentinel. CI runs them as a sandbox, with one pod of each application and standalone Redis, and as production, with two pods and Sentinel.

## License

Redis 8 is offered under RSALv2, SSPLv1 or AGPLv3. Taskmigo selects RSALv2 and uses Redis as internal infrastructure. The chart and the Taskmigo images do not contain Redis; Compose, Kind and tests pull the official image. The client libraries Lettuce and `redis` are MIT licensed. Get a legal review before distributing Redis with Taskmigo or offering Redis itself as a service.
