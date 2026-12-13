---
okf_version: "0.3"
title: Taskmigo Knowledge
description: Product and engineering knowledge for Taskmigo.
---

# Taskmigo knowledge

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

## Product Specification

Start with the affected capability. These documents define approved business behavior and user experience, not coding or API implementation. Read business rules as integrated intent. Screen requirements describe the merged workspace; server support does not establish UI availability. Future approved designs belong to their issue until implementation, requirements and verification land in the same PR. Surface observed defects without making them new rules. Follow the [Product Specification writer](../.agents/skills/product-specification-writer/SKILL.md) and its canonical template.

- [Workspace, authentication and installation](product/workspace.md): Home, sign-in, navigation, account, settings and first-install behavior.
- [People, groups and retention](product/people.md): identity, team relationships and privacy.
- [Access control](product/access.md): permissions, Roles, Statements and authorized resource visibility.
- [Tickets and dynamic fields](product/tickets.md): field registry, Types, Templates and Ticket lifecycle.
- [Ticket screens](product/ticket-screens.md): layout, controls, interaction, responsive states and visual acceptance.
- [Finding resources](product/search.md): filters, sorting, authorized counts and pagination.
- [Audit history](product/audit.md): business change history and privacy.

Use the [design system](../DESIGN.md) for common visual roles and [approved visual references](design/README.md) for the actual appearance. Product behavior and UI changes are reviewed with their implementation and tests in the same PR.

## Implementation and architecture

- [Component Specification writer](../.agents/skills/component-specification-writer/SKILL.md): visual anatomy, dimension blueprints, component boundaries, state ownership and public contracts.

- [UI design system](../DESIGN.md): visual tokens, components, accessibility and responsive layout.
- [Button component specification](architecture/components/button/README.md): public Button and internal primitive boundaries, dimensions, semantics and state ownership.
- [FormInput component specification](architecture/components/form-input/README.md)
- [FormSelectTrigger component specification](architecture/components/form-select-trigger/README.md)
- [CredentialFields component specification](architecture/components/credential-fields/README.md)
- [CredentialError component specification](architecture/components/credential-error/README.md)
- [TaskmigoBrand component specification](architecture/components/taskmigo-brand/README.md)
- [ColorPicker component specification](architecture/components/color-picker/README.md)
- [MarkdownEditor component specification](architecture/components/markdown-editor/README.md)
- [MarkdownContent component specification](architecture/components/markdown-content/README.md)
- [Shared UI package](../client/packages/ui/README.md): public exports, unchanged primitives and integration guidance. See the [required component mapping](../DESIGN.md#required-component-mapping) for choosing Alert, Badge, Card, Input, Label, Popover, Select, Sheet and Table.
- [UI testing and visual baseline approval](design/README.md): component testing, real screenshots, and independent review.
- [Migration lifecycle](architecture/migration-lifecycle.md): choose the correct extension point for managed and first-install data.
- [Server architecture](../server/ARCHITECTURE.md): dependency direction and technical ownership.
- [Integration contracts](architecture/integration-contracts.md): shared protocol guarantees and query/security boundaries.
- [Embedded Language](../server/modules/internal/language/README.md): typed expression semantics and consumer restrictions.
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

The [Product Specification](#product-specification) defines business intent and observable experience. Source, tests and configuration establish implementation facts; generated OpenAPI defines the implemented wire shape. Technical constraints belong to the owning engineering documents. Do not infer approval from implementation or copy derivable details into product documents. Follow the [repository instructions](../AGENTS.md).

[Historical design and implementation plans](archive/) can explain earlier decisions, but are not necessarily current. Verify a historical claim against the current implementation before relying on it.

When adding or moving an article, update the relevant index. Keep the most useful entry points here rather than listing every internal document.
