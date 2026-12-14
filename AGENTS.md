# AGENTS.md

Instructions for AI agents and automated contributors.

## Start here

- Read this file before repository work. Discover applicable AGENTS.md and CONTRIBUTING.md from the root down to every file being changed. More specific rules take precedence on conflict; otherwise rules are cumulative.
- For non-trivial work, use the pinned [AI-DLC lifecycle](docs/engineering/lifecycle/ai-dlc.md) and [Taskmigo delivery policy](.agents/skills/taskmigo-delivery/SKILL.md). In a supported native harness, follow the upstream directive; in ChatGPT Chat or connector-only mode, automatically use the [Chat adapter](.agents/skills/aidlc-chat/SKILL.md). Do not simulate native hooks or run another lifecycle.
- In ChatGPT Chat or connector-only mode, announce each repository skill actually read and selected for use before applying its guidance to task work. Follow the Chat adapter's disclosure rules at start, resume, skill changes and handoff.
- The delivery policy routes applicable repository standards and runbooks. Read the relevant sections before acting, including [CI procedures](docs/runbooks/ci/README.md) for pipeline work and [server instructions](server/AGENTS.md) for server changes.
- Keep agent guidance focused on decisions and invariants not already enforced by executable checks. Use CI, lint configuration and tests as the source of truth for automated constraints; do not duplicate their rules in agent instructions.
- Repository rules, explicit maintainer approval and required verification remain binding even when a native profile omits a stage. Do not treat historical plans or generated engine records as policy.

## Repository requirements

- The [Product Specification](docs/index.md#product-specification) is authoritative for business intent and observable UI/UX. Consult the relevant capability before changing behavior; keep product requirements independent of coding, frameworks and technical contracts. Review approved requirement changes with implementation and tests in the same PR. Engineering rules, source and generated contracts own technical decisions.
- Keep changes focused and preserve unrelated work. Follow the CI runbook's problem-scoped commit ownership; squash temporary/mechanical repairs into their owning problem.
- Keep exactly one Flyway SQL schema file per application major version. During current pre-release development, amend `V1__schema.sql` rather than adding a migration for feature work. Start a new Flyway schema file only on a new application major version. Database ownership tests and build tooling must preserve this invariant.
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for persistence, verification, contribution and PR requirements. Read the applicable contribution guidance and [.github/pull_request_template.md](.github/pull_request_template.md) from the target branch before creating/updating a PR. Keep title, body and checklist current and mark only satisfied items.
- Run required verification sequentially. Required local and current-head CI checks must pass before work is complete. Follow the CI runbook to diagnose current failures, batch fixes, and reverify; report an external blocker or pending evidence explicitly without claiming completion.

See [loop control and readability](docs/engineering/standards/review.md#loop-control-and-readability) when editing loops.
