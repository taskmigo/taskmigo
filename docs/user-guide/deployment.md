---
type: User Guide
title: "Deploy Taskmigo"
description: "Choose a sandbox or production deployment, configure Redis for it, install it and check that it works."
tags:
  - deployment
  - redis
  - kubernetes
---

# Deploy Taskmigo

This guide installs Taskmigo on Kubernetes with the [Helm chart](../../helm/taskmigo/README.md).

## Choose a deployment

|                      | Sandbox                                                          | Production                                                    |
| -------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------- |
| Use it for           | Trials, demonstrations and tests                                 | Daily work                                                    |
| Pods per application | 1                                                                | 2 or more                                                     |
| Redis                | One server (`standalone`)                                        | A primary, replicas and at least three Sentinels (`sentinel`) |
| A pod fails          | Unavailable until it runs again                                  | The other pod continues                                       |
| Redis server fails   | Unavailable until it runs again. Users may have to sign in again | Unavailable for a few seconds, until a replica takes over     |
| Update of Taskmigo   | Short interruption                                               | No interruption                                               |

Taskmigo does not support Redis Cluster. Both deployments work the same way for users.

## Before you start

You need:

- Kubernetes 1.30 or newer, and Helm.
- A PostgreSQL database.
- Redis 8 or newer that meets the [Redis requirements](../runbooks/redis.md#requirements). The chart does not install it. Pay attention to `maxmemory-policy noeviction`: another policy can sign users out at random.
- The Redis users `web` and `client` with the [documented permissions](../runbooks/redis.md#permissions).

## 1. Store the passwords

```bash
kubectl create namespace taskmigo
kubectl -n taskmigo create secret generic taskmigo-secrets \
  --from-literal=database-password='replace-me' \
  --from-literal=system-user-password='replace-me' \
  --from-literal=auth-client-secret='replace-me' \
  --from-literal=auth-session-secret='replace-with-at-least-32-characters' \
  --from-literal=redis-web-password='replace-me' \
  --from-literal=redis-client-password='replace-me'
```

`system-user-password` is the first password of the user `system`.

For production, also create the key that signs logins. All web pods share it:

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 \
  | kubectl -n taskmigo create secret generic taskmigo-signing-key --from-file=oauth-signing-key=/dev/stdin
```

## 2. Write the values

Save the values for your deployment as `values.yaml` and replace the addresses.

### Sandbox

```yaml
database:
  url: jdbc:postgresql://postgresql.example.internal:5432/taskmigo
  username: taskmigo

redis:
  mode: standalone
  host: redis.example.internal
  port: 6379

web:
  publicUrl: https://taskmigo.example
client:
  publicUrl: https://taskmigo.example
  auth:
    issuer: https://taskmigo.example
    allowInsecureRequests: false
    cookie:
      secure: true
```

### Production

`nodes` lists the Sentinels, not the Redis servers. `master` is the name in their `sentinel monitor` setting.

```yaml
database:
  url: jdbc:postgresql://postgresql.example.internal:5432/taskmigo
  username: taskmigo

redis:
  mode: sentinel
  sentinel:
    nodes:
      - sentinel-0.example.internal:26379
      - sentinel-1.example.internal:26379
      - sentinel-2.example.internal:26379
    master: mymaster

web:
  replicas: 2
  publicUrl: https://taskmigo.example
  signingKey:
    existingSecret: taskmigo-signing-key
worker:
  replicas: 2
client:
  replicas: 2
  publicUrl: https://taskmigo.example
  auth:
    issuer: https://taskmigo.example
    allowInsecureRequests: false
    cookie:
      secure: true
```

To publish the address through a Gateway, add the [Gateway API values](../../helm/taskmigo/README.md#gateway-api).

## 3. Adjust the Redis connection

Skip what does not apply.

### Sentinels with a password

Add the password to `taskmigo-secrets`, for example as `redis-sentinel-password`, and name it:

```yaml
redis:
  sentinel:
    username: sentinel
    passwordKey: redis-sentinel-password
```

### One shared Redis password

If Redis has no separate users, use its `default` user and store the same password under both keys of the Secret. Each application can then read the other's data in Redis.

```yaml
redis:
  web:
    username: default
  client:
    username: default
```

### Encrypted connection

```yaml
redis:
  tls:
    enabled: true
    # Only for a certificate from a private authority:
    caSecret: redis-ca
```

```bash
kubectl -n taskmigo create secret generic redis-ca --from-file=ca.crt=./ca.crt
```

With Sentinel, this encrypts the connections to the Sentinels as well. Every certificate must be valid for the address in the values and for the address that the Sentinels announce.

## 4. Install and check

```bash
helm upgrade --install taskmigo ./helm/taskmigo --namespace taskmigo --values values.yaml --wait --timeout 10m
```

Then open Taskmigo and sign in as `system`.

**Sign-in is the check for Redis.** The pods start even when the Redis settings are wrong. If the page answers HTTP 503, follow [configuration problems](../runbooks/redis.md#configuration-problems).

## Move from sandbox to production

1. Create `taskmigo-signing-key` as in step 1.
2. Change `values.yaml` to the production values and run the command of step 4 again.

Users sign in again once, because the new Redis service does not know their logins.
