---
type: Engineering Standard
title: "Deployment design criteria"
description: "Goals, product boundary and criteria for self-hosting, Helm chart and Kubernetes design."
tags:
  - deployment
  - self-hosting
  - helm
  - kubernetes
---

# Deployment design criteria

Use these criteria to design or review how Taskmigo is packaged, deployed and operated. The [infrastructure advisor](../../../.claude/agents/infra.md) applies them. They are targets for new work: the current chart does not meet all of them, and a gap is not a reason to block an unrelated change.

## Goals

- An operator can self-host Taskmigo easily, without knowing its source code.
- Helm on Kubernetes is the primary installation path.

Ease of installation does not outrank data safety or security. A proposal that trades one for the other says so.

## Product boundary

Taskmigo ships Taskmigo only: its own applications, images and Helm chart. PostgreSQL, Redis and every other service it depends on are external services. The operator provides and runs them, and the chart connects to them.

The chart never deploys or bundles such a service, neither as a subchart or template nor as an optional or trial setting. `compose.yaml` and `deploy/` start them for development and CI only.

## Decisions already made

These documents own the current deployment decisions, and this page does not repeat them. A proposal that changes one says why and updates its owner in the same pull request.

- [Chart reference](../../../helm/taskmigo/README.md): installation lifecycle, Secrets, signing key and Gateway API.
- [Deployment guide](../../user-guide/deployment.md): sandbox and production setups.
- [Redis runbook](../../runbooks/redis.md): topologies, memory policy, failure behavior and license.
- [Migration lifecycle](../../architecture/migration-lifecycle.md), [session renewal](../../architecture/session-renewal.md) and [HTTP sessions](../../runbooks/http-sessions.md): behavior that a deployment must preserve.
- [Versioning](versioning.md): which versions the chart carries and when they change.

## Self-hosting

| ID      | Criterion                                                                                                                                                               |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SELF-01 | Taskmigo's images and chart are published under an immutable version. An operator does not need to clone the repository or build.                                       |
| SELF-02 | An installation needs few required values. The others have safe defaults, and a missing or contradictory value fails at render or install with a message that names it. |
| SELF-03 | A sandbox has a short, documented path to the first sign-in with the operator's own PostgreSQL and Redis.                                                               |
| SELF-04 | Creating each secret is documented, an upgrade never regenerates one, and an operator can supply their own Secret.                                                      |
| SELF-05 | Upgrade, rollback, backup and restore are documented, including what the operator backs up and what a user loses, such as a sign-in.                                    |
| SELF-06 | An installation can be checked with a documented step, and a failure points the operator to the cause.                                                                  |

## Helm chart

| ID      | Criterion                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HELM-01 | Each value is documented in `values.yaml`, uses camelCase and is read by a template. Prefer maps over lists where an operator overrides single entries. |
| HELM-02 | Names and labels come from the shared helpers. Selectors stay the same across upgrades.                                                                 |
| HELM-03 | Images use a fixed tag or digest, and the pull policy is a value.                                                                                       |
| HELM-04 | ServiceAccount and RBAC settings follow the Helm conventions; a workload gets only the access that it needs.                                            |
| HELM-05 | A resource that needs an extra controller or CRD is optional and off by default.                                                                        |
| HELM-06 | What a hook needs exists before the hook runs. Hook resources are not part of the release, so say what `helm uninstall` leaves behind.                  |
| HELM-07 | A value that must stay stable does not come from random generation or `lookup`, which gives no cluster data when a chart is rendered without a server.  |
| HELM-08 | Every supported configuration is rendered by `task kubernetes:validate`, and new runtime behavior is covered by the Kind integration workflow.          |

## Kubernetes

| ID     | Criterion                                                                                                                                                                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K8S-01 | Pods meet the Restricted Pod Security Standard. A pod that does not call the Kubernetes API does not mount an API token.                                                                                |
| K8S-02 | Resource requests and limits come from measurements and leave room for the JVM settings in the server image.                                                                                            |
| K8S-03 | A liveness probe fails only for a state that a restart fixes, and does not depend on another service. Slow starts use a startup probe.                                                                  |
| K8S-04 | An application with several replicas keeps no state that only one pod has and spreads across nodes. A disruption budget limits voluntary disruption and still lets a single-replica installation drain. |
| K8S-05 | A rolling update and a drain finish requests in progress, within the pod's grace period.                                                                                                                |
| K8S-06 | Only the public routes are exposed, with TLS in production. Secret values stay out of values files, images and logs.                                                                                    |

## Official references

- Helm [chart best practices](https://helm.sh/docs/chart_best_practices/), [hooks](https://helm.sh/docs/topics/charts_hooks/), [charts and value schemas](https://helm.sh/docs/topics/charts) and [OCI registries](https://helm.sh/docs/topics/registries).
- Kubernetes [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/), [probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/), [disruptions](https://kubernetes.io/docs/concepts/workloads/pods/disruptions/) and [Secret good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/).
