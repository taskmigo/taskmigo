# Taskmigo engineering knowledge

Start here when developing, reviewing, operating, or investigating Taskmigo. This is a shared engineering reference for developers and AI agents, maintained alongside the implementation rather than in an agent-specific memory store.

## Find guidance by task or symptom

| Task or symptom                   | Start here                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| Formatter changed unrelated lines | [Guide](engineering/ci-formatting.md)                                               |
| Server build failed               | [Guide](engineering/ci-gradle.md)                                                   |
| REST schema drift                 | [Guide](engineering/ci-openapi.md)                                                  |
| Qodana fails after cache restore  | [Guide](engineering/ci-qodana.md)                                                   |
| Resume work or check approval     | [Guide](engineering/../../.agents/skills/aidlc-chat/SKILL.md)                       |
| PR head changed                   | [Guide](engineering/ci-evidence.md)                                                 |
| Bulk connector edits              | [Guide](engineering/connector-runbook.md)                                           |
| Change a Flyway schema            | [Guide](engineering/migration-lifecycle.md)                                         |
| Version or Changie failure        | [Guide](engineering/versioning.md)                                                  |
| Change an architecture boundary   | [Guide](engineering/review-design-workflow.md)                                      |
| Change CI selection               | [Guide](engineering/ci-evidence.md#central-verification)                            |
| Prevent a historical regression   | [Guide](engineering/knowledge-maintenance.md#incident-driven-regression-prevention) |

## Get started

- [Repository navigation](engineering/repository-navigation.md): locate ownership, implementation, contracts, and tests.
- [Contribution guide](../CONTRIBUTING.md): development setup, required checks, and PR conventions.
- [AI-driven development](engineering/ai-dlc.md): Chat and native workflows, approval, checkpoints, and delivery.
- [Review standards](engineering/review-standards.md): semantic boundaries, scoped reviews and direct-consumer checks.
- [Server testing](engineering/server/testing.md) and [Java documentation](engineering/server/java-documentation.md): repository conventions and templates.
- [Knowledge maintenance](engineering/knowledge-maintenance.md): how to contribute and keep these articles useful.

## Implementation and architecture

- [UI design system](../DESIGN.md): visual tokens, components, accessibility and responsive layout.
- [UI testing and visual baseline approval](design/README.md): component testing, real screenshots, and independent review.
- [Migration lifecycle](engineering/migration-lifecycle.md): choose the correct extension point for managed and first-install data.
- [Audit attribution](audit-attribution.md): actor, executor, cause, transaction ownership, and async propagation.
- [Native TypeScript](engineering/native-typescript.md) covers compiler policy, workspace boundaries, editor support and benchmarks.
- [E2E SDK and testing](../e2e/README.md): browser and API transport, SDK boundaries, and running tests.

## Operations and troubleshooting

- [HTTP sessions](operations/http-sessions.md): deployment, persistence, and session lifecycle.
- [CI runbook](engineering/ci-runbook.md): PR delivery, current-head diagnostics, canonical CI artifacts and commit ownership.
- [Connector runbook](engineering/connector-runbook.md): atomic remote refactors, mutation budgets and leases.
- [Reading CI evidence](engineering/ci-evidence.md): distinguish source errors from tooling failures, locate useful artifacts, and verify the right revision.
- [Helm deployment reference](../helm/taskmigo/README.md): chart usage and configuration.

## Source of truth

The [Taskmigo specification](https://github.com/taskmigo/specification) defines intended product behavior. Source code, tests and configuration establish actual implementation. These articles explain how to work with that implementation and link to its evidence; they are not a replacement for the specification, executable contracts, or [repository instructions](../AGENTS.md).

[Historical design and implementation plans](superpowers/) can explain earlier decisions, but are not necessarily current. Verify a historical claim against the current implementation before relying on it.

When adding or moving an article, update the relevant index. Keep the most useful entry points here rather than listing every internal document.
