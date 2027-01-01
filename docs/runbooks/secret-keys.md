---
type: Runbook
title: "Keys for stored secrets"
description: "The deployment keys that encrypt the mail server password: how to create, supply and replace them."
tags:
  - email
  - security
  - deployment
---

# Keys for stored secrets

Taskmigo encrypts the [mail server password](../product/email.md#email-br-0005--protect-the-mail-server-password) with
AES-256-GCM. The keys come from the deployment and are never stored in the database, which holds only the identifier of
the key that encrypted each secret. Back up the keys separately from the database: a database without its key cannot
send with the stored password.

## Create a key

A key is written as `<identifier>:<Base64 of 32 bytes>`. The identifier has 1 to 64 letters, digits, dots, underscores
or hyphens, and is never used for another key.

```bash
printf '2027-01:%s\n' "$(openssl rand -base64 32)"
```

## Supply the keys

| Setting       | Environment variable            | Meaning                                       |
| ------------- | ------------------------------- | --------------------------------------------- |
| Active key    | `TASKMIGO_SECRET_KEY`           | Encrypts new secrets                          |
| Previous keys | `TASKMIGO_SECRET_PREVIOUS_KEYS` | Only decrypt; several are separated by commas |

Web and Worker need the same keys. With the Helm chart, put them in a Secret and set `email.secretKeys`:

```bash
kubectl -n taskmigo create secret generic taskmigo-email-keys --from-literal=secret-key="2027-01:$(openssl rand -base64 32)"
```

```yaml
email:
  secretKeys:
    existingSecret: taskmigo-email-keys
```

A malformed key stops the applications at start. The value is not logged.

## Replace a key

1. Supply the new key as the active key and the old one as a previous key, and restart web and worker.
2. Under **System settings → Email**, enter the password again. It is now encrypted with the new key.
3. Remove the old key from the previous keys.

## A key is missing

A message waiting to be sent is retried and then Failed with `key_unavailable`. The Email page asks to enter the
password again. Supply the old key again, or enter the password again with an active key.
