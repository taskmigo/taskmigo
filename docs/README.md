# Taskmigo engineering knowledge

## Find guidance by task or symptom

| Task or symptom                   | Start here                                                                                    |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| Formatter changed unrelated lines | [Guide](runbooks/ci/formatting.md)                                                            |
| Server build failed               | [Guide](runbooks/ci/gradle.md)                                                                |
| REST schema drift                 | [Guide](runbooks/ci/openapi.md)                                                               |
| Qodana fails after cache restore  | [Guide](runbooks/ci/qodana.md)                                                                |
| Resume work or check approval     | [Guide](../.agents/skills/aidlc-chat/SKILL.md)                                                |
| PR head changed                   | [Guide](runbooks/ci/evidence.md)                                                              |
| Bulk connector edits              | [Guide](runbooks/github-connector.md)                                                         |
| Change a Flyway schema            | [Guide](architecture/migration-lifecycle.md)                                                  |
| Version or Changie failure        | [Guide](engineering/standards/versioning.md)                                                  |
| Change an architecture boundary   | [Guide](engineering/standards/design-workflow.md)                                             |
| Change CI selection               | [Guide](runbooks/ci/evidence.md#central-verification)                                         |
| Prevent a historical regression   | [Guide](engineering/standards/knowledge-maintenance.md#incident-driven-regression-prevention) |

## Get started

- [Engineering standards and setup](engineering/README.md) for lifecycle, review and language-specific guidance.
- [Repository navigation](architecture/repository-navigation.md): locate ownership, implementation, contracts, and tests.
- [Contribution guide](../CONTRIBUTING.md): development setup, required checks, and PR conventions.

## Implementation and architecture

- [UI design system](../DESIGN.md): visual tokens, components, accessibility and responsive layout.
- [UI testing and visual baseline approval](design/README.md): component testing, real screenshots, and independent review.
- [Migration lifecycle](architecture/migration-lifecycle.md): choose the correct extension point for managed and first-install data.
- [Audit attribution](architecture/audit-attribution.md): actor, executor, cause, transaction ownership, and async propagation.
- [Native TypeScript](engineering/client/native-typescript.md) covers compiler policy, workspace boundaries, editor support and benchmarks.
- [E2E SDK and testing](../e2e/README.md): browser and API transport, SDK boundaries, and running tests.

## Operations and troubleshooting

- [HTTP sessions](runbooks/http-sessions.md): deployment, persistence, and session lifecycle.
- [CI runbook](runbooks/ci/README.md): PR delivery, current-head diagnostics, canonical CI artifacts and commit ownership.
- [Connector runbook](runbooks/github-connector.md): atomic remote refactors, mutation budgets and leases.
- [Reading CI evidence](runbooks/ci/evidence.md): distinguish source errors from tooling failures, locate useful artifacts, and verify the right revision.
- [Helm deployment reference](../helm/taskmigo/README.md): chart usage and configuration.

## Evidence

- [Agent and developer trials](evidence/agent-evaluation.md)
- [CI measurements](evidence/ci-performance.md) and [visual experiments](evidence/visual-performance.md)

## Source of truth

The [specification](https://github.com/taskmigo/specification) defines intended behavior. Verify implementation in source, tests and configuration. Follow the [repository instructions](../AGENTS.md).

[Historical design and implementation plans](archive/) can explain earlier decisions, but are not necessarily current. Verify a historical claim against the current implementation before relying on it.

When adding or moving an article, update the relevant index. Keep the most useful entry points here rather than listing every internal document.
