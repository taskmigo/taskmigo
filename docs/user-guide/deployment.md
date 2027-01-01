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

No release publishes the images yet. [Build them](../engineering/standards/versioning.md#build-artifacts), push them to a registry that
the cluster can reach, and set `image.repository` and `image.tag` for `migration`, `web`, `worker` and `client`.

Meet the [chart prerequisites](../../helm/taskmigo/README.md#prerequisites), which include your own PostgreSQL and Redis.
Then prepare Redis:

- Create the users `web` and `client` with the [documented permissions](../runbooks/redis.md#permissions).
- Set `maxmemory-policy noeviction`. Another policy can sign users out at random.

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

## Email

Taskmigo runs without email. To send mail, provide RabbitMQ as described in the
[RabbitMQ runbook](../runbooks/rabbitmq.md), create a key as described in the [keys runbook](../runbooks/secret-keys.md),
add the broker password to `taskmigo-secrets` as `rabbitmq-password`, and add the values:

```yaml
rabbitmq:
  host: rabbitmq.example.internal
email:
  secretKeys:
    existingSecret: taskmigo-email-keys
  # Only for a mail server certificate from a private authority:
  certificateAuthorities:
    secret: mail-ca
```

Then save the mail server under **System settings → Email** and send a test.

## 4. Install and check

```bash
helm upgrade --install taskmigo ./helm/taskmigo --namespace taskmigo --values values.yaml --wait --timeout 10m
```

Then open Taskmigo and sign in as `system`.

To check the applications from inside the cluster, add `tests.enabled: true` to the values, install again and run
`helm test taskmigo --namespace taskmigo --logs`.

**Sign-in is the check for Redis.** The pods start even when the Redis settings are wrong. If the page answers HTTP 503, follow [configuration problems](../runbooks/redis.md#configuration-problems).

## Back up, roll back and remove

- Before an upgrade, back up the PostgreSQL database and your Secrets. Without `web.signingKey.existingSecret` the
  signing key is on a volume instead, and users sign in again if it is lost.
- `helm rollback` does not run the migration, so older applications would meet the newer database. To go back, delete the
  Taskmigo Deployments with `kubectl -n taskmigo delete deployment -l app.kubernetes.io/name=taskmigo,app.kubernetes.io/instance=taskmigo`, restore the
  database backup from before the upgrade and install the older version.
- A restore undoes later changes. Old passwords, removed users or access and ended sessions come back, so keep users out
  until you have applied those changes again.
  Users who signed in or were renewed after the backup have to sign in again.
- `helm uninstall` keeps your database, your Secrets, the migration Job and the test pod. It deletes a signing key volume
  that the chart created.

## Move from sandbox to production

1. Create `taskmigo-signing-key` as in step 1.
2. Change `values.yaml` to the production values and run the command of step 4 again.

Users sign in again once, because the new Redis service does not know their logins.
