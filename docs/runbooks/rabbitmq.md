---
type: Runbook
title: "RabbitMQ and email delivery"
description: "What Taskmigo expects from an external RabbitMQ service, how email behaves without it, and its telemetry."
tags:
  - rabbitmq
  - email
  - deployment
---

# RabbitMQ and email delivery

RabbitMQ is external infrastructure, like PostgreSQL and Redis. Taskmigo connects to it and does not deploy, scale or
back it up. It is needed only for [email](../product/email.md). The web and worker applications connect to it; the
migration job and the client do not. PostgreSQL holds the state of every message, and a queue message carries only the
identifier of a delivery and the number of its attempt.

## Requirements

- **Version:** RabbitMQ 4.3 or newer. The Worker logs an older version and does not consume.
- **Virtual host and user:** give Taskmigo its own virtual host, or its own queue name prefix, and a user of its own.
- **Queues:** quorum queues whose names start with `taskmigo.email.`, declared by the applications: one work queue, its
  dead-letter queue and one retry queue for each delay.
- **Network:** web and worker reach the broker. TLS is optional; when it is on, the certificate and host name are
  verified.

## Permissions

```bash
rabbitmqctl add_vhost taskmigo
rabbitmqctl add_user taskmigo 'PASSWORD'
rabbitmqctl set_permissions -p taskmigo taskmigo '^taskmigo\.email\..*' '^(amq\.default|taskmigo\.email\..*)$' '^taskmigo\.email\..*'
```

Publishing goes through the default exchange, which the write permission names `amq.default`.

## Settings

The Helm chart sets these from its `rabbitmq` values. Without a host or addresses, the applications start, connect to no
broker and report that email is not set up.

| Setting      | Environment variable                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Address      | `SPRING_RABBITMQ_HOST`, `_PORT`, or `SPRING_RABBITMQ_ADDRESSES`                                |
| Virtual host | `SPRING_RABBITMQ_VIRTUAL_HOST`                                                                 |
| Credentials  | `SPRING_RABBITMQ_USERNAME`, `_PASSWORD`                                                        |
| TLS          | `SPRING_RABBITMQ_SSL_ENABLED`                                                                  |
| Private CA   | `SPRING_RABBITMQ_SSL_BUNDLE=rabbitmq`, `SPRING_SSL_BUNDLE_PEM_RABBITMQ_TRUSTSTORE_CERTIFICATE` |

## Failure behavior

The broker is in neither liveness nor readiness.

| Problem                           | What happens                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------- |
| RabbitMQ is down                  | Requests are accepted and published once it returns. The Worker publishes them again. |
| A message is lost                 | A message that stays unsent for 5 minutes past its time is published again.           |
| A message cannot be processed     | It moves to the dead-letter queue after 5 deliveries and its delivery is Failed.      |
| The database is down              | The Worker waits and takes the message again. No delivery fails.                      |
| A Worker is killed while it sends | The delivery ends Unknown and is not sent again.                                      |

Do not move messages from the dead-letter queue back by hand: the delivery behind them is already final.

## Shutdown

A Worker that stops takes no new message and waits up to 75 seconds for the emails that are being sent. Give its
container at least 90 seconds, as the chart does.

## Telemetry

| Meter                                      | Meaning                                        |
| ------------------------------------------ | ---------------------------------------------- |
| `taskmigo.email.failed`                    | Deliveries that ended Failed, by `reason`      |
| `taskmigo.email.unknown`                   | Deliveries that ended Unknown                  |
| `taskmigo.email.dead-lettered`             | Messages the broker gave up on                 |
| `taskmigo.email.handler.failed`            | Failures of a feature's handler, by `template` |
| `taskmigo.email.oldest-unfinished.seconds` | Age of the oldest unfinished delivery          |

Each of these also writes a log line without an address, subject or server reply.
