---
type: Runbook
title: "RabbitMQ and email delivery"
description: "What Taskmigo expects from the external RabbitMQ service that it requires, how it behaves during an outage, and its telemetry."
tags:
  - rabbitmq
  - email
  - deployment
---

# RabbitMQ and email delivery

RabbitMQ is required external infrastructure, like PostgreSQL and Redis. Taskmigo connects to it and does not deploy,
scale or back it up. The web and worker applications need it to start; the migration job and the client do not use it.
Today it carries [email](../product/email.md). PostgreSQL holds the state of every message, and a queue message carries
only the identifier of a delivery and the number of its attempt.

## Requirements

- **Version:** RabbitMQ 4.3 or newer. Web and Worker do not start with an older one.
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

The Helm chart sets these from its `rabbitmq` values. The address, the user name and the password have no default: an
application without one of them does not start, and never falls back to `localhost` or `guest`. The virtual host is `/`
unless it is set. The user name and password may be part of the first address, as `amqp://user:password@host:port`, if
they hold only letters, digits and `._~!$&'()*+;=-`; others go in `SPRING_RABBITMQ_USERNAME` and
`SPRING_RABBITMQ_PASSWORD`. Whether TLS is used follows the first address: `amqps://` turns it on, `amqp://` off
whatever the TLS setting says, and without a scheme the setting decides. The applications refuse addresses that would
connect without the TLS that is asked for, or that set a trust store or key store while `SPRING_RABBITMQ_SSL_ENABLED` is not set. A list of addresses
has no empty entry, and `SPRING_RABBITMQ_HOST` holds one host name or IP address, an IPv6 address in brackets. Spring
replaces `${...}` in a value when it names something: write `\${` to keep it as it is.

| Setting      | Environment variable                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Address      | `SPRING_RABBITMQ_HOST`, `_PORT`, or `SPRING_RABBITMQ_ADDRESSES`                                |
| Virtual host | `SPRING_RABBITMQ_VIRTUAL_HOST`                                                                 |
| Credentials  | `SPRING_RABBITMQ_USERNAME`, `_PASSWORD`                                                        |
| TLS          | `SPRING_RABBITMQ_SSL_ENABLED`                                                                  |
| Private CA   | `SPRING_RABBITMQ_SSL_BUNDLE=rabbitmq`, `SPRING_SSL_BUNDLE_PEM_RABBITMQ_TRUSTSTORE_CERTIFICATE` |

`SPRING_RABBITMQ_PORT` applies with `SPRING_RABBITMQ_HOST` only: an address without a port uses the default port.

Set both variables for a private CA: a certificate without `SPRING_RABBITMQ_SSL_BUNDLE` is not used, and the bundle is
what turns TLS on. In the chart, `rabbitmq.tls.caSecret` needs `rabbitmq.tls.enabled`.

## Start

Web and Worker check the broker before they serve a request or consume a message, and declare the queues. A broker that
cannot be reached is tried again for 60 seconds (`TASKMIGO_BROKER_STARTUP_TIMEOUT`); an attempt that hangs can add to that. Refused credentials, virtual
host, permissions or queues, an untrusted certificate and an older version stop the start without waiting for that
limit. The log ends with **APPLICATION FAILED TO START**, a description that names what to check and never a configured
value. A restarted pod keeps that log under `kubectl logs --previous`.

| Message                                                                 | What to check                                                       |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `SPRING_RABBITMQ_… is not set`                                          | The setting that the message names                                  |
| `SPRING_RABBITMQ_… cannot be read`, `… must be`, `… has an empty entry` | How the setting that the message names is written                   |
| `would connect without TLS`, `TLS is off`                               | The TLS settings and the scheme of the first address                |
| `RabbitMQ cannot be reached`                                            | Address, port, network, whether the broker runs                     |
| `RabbitMQ refuses the credentials`                                      | User name and password                                              |
| `RabbitMQ refuses the virtual host`                                     | The virtual host exists, the user may use it, and connection limits |
| `RabbitMQ refuses the definition`                                       | Existing `taskmigo.email.` queues and limits of the host            |
| `RabbitMQ refuses to declare the queues`                                | The [permissions](#permissions)                                     |
| `The certificate … is not trusted`                                      | Certificate authority and validity                                  |
| `The certificate … does not belong`                                     | The certificate covers the configured host name                     |
| `RabbitMQ … is older than 4.3`, `no version`                            | Upgrade the broker, and check what answers at that address          |

## Health

Web answers `/health/live` and `/health/ready` on port 8081, and the Worker on port 8082 (`TASKMIGO_HEALTH_PORT`). No
Service or route of the chart publishes these ports. Readiness fails within about 20 seconds of a broker outage and
recovers without a restart. Liveness does not depend on the broker, so an outage restarts nothing. The chart sets the
probes to these ports, so do not set `TASKMIGO_HEALTH_PORT` in a chart deployment.

**An outage makes Web not ready, which takes the whole application offline, not only email**: a Service sends requests
only to ready pods. Run RabbitMQ as available as PostgreSQL. The chart's readiness probes tolerate three failed checks,
15 seconds. Meanwhile the client answers signed-in pages with HTTP 503 and the text "Authentication temporarily
unavailable", although the cause is the broker.

## Failure behavior

| Problem                           | What happens                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| RabbitMQ is down                  | Web and Worker are not ready. A request that still arrives is stored and sent later. |
| A message is lost                 | A message that stays unsent for 5 minutes past its time is published again.          |
| A message cannot be processed     | It moves to the dead-letter queue after 5 deliveries and its delivery is Failed.     |
| The database is down              | The Worker waits and takes the message again. No delivery fails.                     |
| A Worker is killed while it sends | The delivery ends Unknown and is not sent again.                                     |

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
