---
okf_version: "0.3"
title: Taskmigo Knowledge
description: Product and engineering knowledge for Taskmigo.
---

# Taskmigo knowledge

## Find guidance by task or symptom

| Task or symptom                          | Start here                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| Formatter changed unrelated lines        | [Guide](runbooks/ci/formatting.md)                                        |
| Server build failed                      | [Guide](runbooks/ci/gradle.md)                                            |
| REST schema drift                        | [Guide](runbooks/ci/openapi.md)                                           |
| Qodana fails after cache restore         | [Guide](runbooks/ci/qodana.md)                                            |
| PR head changed                          | [Guide](runbooks/ci/evidence.md)                                          |
| Change a Flyway schema                   | [Guide](architecture/migration-lifecycle.md)                              |
| Version or Changie failure               | [Guide](engineering/standards/versioning.md)                              |
| Change access, visibility or eligibility | [Authorization analysis](engineering/standards/authorization-analysis.md) |
| Change CI selection                      | [Guide](runbooks/ci/evidence.md#central-verification)                     |

## Get started

- [ACL matrix](user-guide/access-matrix.md): what a user with the installed Roles can do and see.
- [Deploy Taskmigo](user-guide/deployment.md): choose a sandbox or production deployment, configure Redis and check the result.
- [Engineering standards and setup](engineering/README.md) for versioning and language-specific guidance.
- [Run Taskmigo locally on Windows (WSL2)](engineering/local-setup-wsl2.md): mise setup, then the Kind or development-mode stack.
- [Repository navigation](architecture/repository-navigation.md): locate ownership, implementation, contracts, and tests.
- [Contribution guide](../CONTRIBUTING.md): development setup, required checks, and PR conventions.

## Product Specification

Start with the affected capability. These documents define approved business behavior and user experience, not coding or API implementation. Read business rules as integrated intent. Screen requirements describe the merged workspace; server support does not establish UI availability. Future approved designs belong to their issue until implementation, requirements and verification land in the same PR. Surface observed defects without making them new rules. Follow the [Product Specification writer](../.agents/skills/product-specification-writer/SKILL.md) and its canonical template. Requirement IDs use full business capability names, BR/FR/UI/AC and a four-digit sequence. Identities are immutable; the one-time normalization is recorded in [PR #501](https://github.com/taskmigo/taskmigo/pull/501#issuecomment-7670548730). Withdrawn identities are reserved in the [retirement registry](product/retired-requirements.json).

- [General requirements](product/general.md): cross-cutting rules such as Unicode 17.0 text and character counting.
- [Workspace, authentication and installation](product/workspace.md): Home, sign-in, navigation, account, settings and first-install behavior.
- [People, groups and retention](product/people.md): identity, team relationships and privacy.
- [Access control](product/access.md): permissions, Roles, Statements and authorized resource visibility.
- [Tickets and dynamic fields](product/tickets.md): field registry, Types, Templates and Ticket lifecycle.
- [Ticket screens](product/ticket-screens.md): layout, controls, interaction, responsive states and visual acceptance.
- [Finding resources](product/search.md): filters, sorting, authorized counts and pagination.
- [Audit history](product/audit.md): business change history and privacy.
- [Email](product/email.md): the Instance mail server, test email and message delivery.

Use the [design system](../DESIGN.md) for common visual roles and [approved visual references](design/README.md) for the actual appearance. Product behavior and UI changes are reviewed with their implementation and tests in the same PR.

## Implementation and architecture

- [Architecture Documentation writer](../.agents/skills/architecture-documentation-writer/SKILL.md): system boundaries, runtime semantics, design rationale and source-first documentation.
- [GitHub issue auditor](../.agents/skills/github-issue-auditor/SKILL.md): audit open issues against a pinned source branch and close only with complete evidence.
- [Dependency upgrader](../.agents/skills/dependency-upgrader/SKILL.md): upgrade libraries, tools, images and actions anywhere in the repository and move off what the new versions deprecate.

- [Kernel-based modular architecture](architecture/kernel-based-modular-architecture.md): unified application, native MessageChannel and SDK/Kernel ownership.

- [Component Specification writer](../.agents/skills/component-specification-writer/SKILL.md): visual anatomy, dimension blueprints, component boundaries, state ownership and public contracts.

- [UI design system](../DESIGN.md): visual tokens, components, accessibility and responsive layout.
- [Button component specification](architecture/components/button/README.md): public Button and internal primitive boundaries, dimensions, semantics and state ownership.
- [UI testing and visual baseline approval](design/README.md): component testing, real screenshots, and independent review.
- [Session renewal across replicas](architecture/session-renewal.md): shared browser logins, refresh-token rotation and distributed locks.
- [Migration lifecycle](architecture/migration-lifecycle.md): choose the correct extension point for managed and first-install data.
- [Organization and Project ownership](architecture/organization-project-ownership.md): business scope identity, resource ownership, authorization context and lifecycle decisions.
- [Access scopes](architecture/access-scopes.md): how access rules of the Instance, Organizations and Projects are selected, decided and given.
- [Server architecture](../server/ARCHITECTURE.md): dependency direction and technical ownership.
- [Integration contracts](architecture/integration-contracts.md): shared protocol guarantees and query/security boundaries.
- [Embedded Language](../server/modules/internal/language/README.md): typed expression semantics and consumer restrictions.
- [Audit attribution](architecture/audit-attribution.md): actor, executor, cause, transaction ownership, and async propagation.
- [UI authorization](architecture/ui-authorization.md): which parts of the workspace UI Statements protect, how they are named and how decisions reach the screen.
- [ACL log](architecture/acl-log.md): how access decisions are recorded, explained, masked and deleted.
- [Redaction](architecture/redaction.md): the shared rules that mask sensitive data before it is stored or sent.
- [Native TypeScript](engineering/client/native-typescript.md) covers compiler policy, workspace boundaries, editor support and benchmarks.
- [Code review criteria](engineering/standards/code-review.md): what independent Software Architect checks for performance, clean code, project structure and design patterns, and how it uses telemetry.
- [Test-driven development](engineering/standards/test-driven-development.md): the Red-Green-Refactor workflow, its evidence and exceptions.
- [Property-based testing](engineering/standards/property-based-testing.md): fast-check, replaying failures and the Java decision.
- [Mutation testing](engineering/standards/mutation-testing.md): mutated rules, reading survivors and the baseline.
- [Test case queries](../testing/cases/README.md#query-cases): list, run and join the evidence of cases without reading whole files.
- [Test determinism and concurrency](engineering/standards/test-determinism.md): what runs in parallel, shared state and reproducing order dependence.
- [Test execution reporting](engineering/standards/test-reporting.md): execution evidence from CI and Allure Report 3.
- [Test layers](engineering/standards/test-layers.md): which layer owns which behavior, and how to move a test.
- [Authorization analysis](engineering/standards/authorization-analysis.md): required evidence for coding and independently reviewing changes that affect permissions, visibility or eligibility.
- [Review workflow](engineering/standards/review-workflow.md): which reviews a change needs, and when a reviewer is resumed or started new.
- [Independent Quality Control](engineering/standards/independent-quality-control.md): how test cases are designed and how an author and the separate `quality-control` agent work together on every change.
- [Infrastructure advisor](../.claude/agents/infra.md): advice on self-hosting, Helm and Kubernetes design.
- [Deployment design criteria](engineering/standards/deployment-design.md): goals, product boundary and criteria for packaging and running Taskmigo.
- [Independent security review](../.claude/agents/security-reviewer.md): adversarial review of security-sensitive changes; [activation](../CONTRIBUTING.md#change-quality) and [review regression scenarios](engineering/standards/security-review-scenarios.md).
- [Design library](../design/README.md): the OpenPencil components and screens that follow DESIGN.md, their checks and their [skill](../.agents/skills/openpencil/SKILL.md).
- [Designer](../.claude/agents/designer.md): UI and UX design, and the evidence-based review of material user experience changes; activation and independence are governed by the [contribution guide](../CONTRIBUTING.md#change-quality).
- [Test cases](../testing/cases/README.md): what must be true for each capability and which test proves it.
- [E2E test writer](../.agents/skills/e2e-test-writer/SKILL.md): specification-driven business scenarios and requirement traceability.
- [E2E SDK and testing](../e2e/README.md): browser and API transport, SDK boundaries, and running tests.
- [Visual tests](../visual/README.md): layout of the screenshot suite and how to capture and compare.

## Operations and troubleshooting

- [Redis](runbooks/redis.md): requirements, topologies, configuration, failure behavior and telemetry.
- [RabbitMQ and email delivery](runbooks/rabbitmq.md): requirements, permissions, failure behavior and telemetry.
- [Keys for stored secrets](runbooks/secret-keys.md): create, supply and replace the keys that encrypt the mail password.
- [HTTP sessions](runbooks/http-sessions.md): deployment, persistence, and session lifecycle.
- [CI runbook](runbooks/ci/README.md): PR delivery, current-head diagnostics, canonical CI artifacts and commit ownership.
- [E2E diagnostics evidence](runbooks/ci/e2e-diagnostics.md): OpenTelemetry artifact from the original failed E2E execution and its offline CLI.
- [Reading CI evidence](runbooks/ci/evidence.md): distinguish source errors from tooling failures, locate useful artifacts, and verify the right revision.
- [Helm deployment reference](../helm/taskmigo/README.md): chart usage and configuration.

## Evidence

- [CI measurements](evidence/ci-performance.md) and [visual experiments](evidence/visual-performance.md)
- [Testing architecture baseline](evidence/testing-baseline.md)
- [Test case catalogue format decision](evidence/test-catalogue-format.md)

## Source of truth

The [Product Specification](#product-specification) defines business intent and observable experience. Source, tests and configuration establish implementation facts; generated OpenAPI defines the implemented wire shape. Technical constraints belong to the owning engineering documents. Do not infer approval from implementation or copy derivable details into product documents. Follow the [repository instructions](../AGENTS.md).

When adding or moving an article, update the relevant index. Keep the most useful entry points here rather than listing every internal document.
