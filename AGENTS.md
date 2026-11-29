# AGENTS.md

Instructions for AI agents and automated contributors.

## Start here

- Read this file before repository work. Discover applicable AGENTS.md and CONTRIBUTING.md from the root down to every file being changed. More specific rules take precedence on conflict; otherwise rules are cumulative.
- For non-trivial work, use the pinned [AI-DLC lifecycle](docs/engineering/ai-dlc.md) and [Taskmigo delivery policy](.agents/skills/taskmigo-delivery/SKILL.md). In a supported native harness, follow the upstream directive; in ChatGPT Chat or connector-only mode, automatically use the [Chat adapter](.agents/skills/aidlc-chat/SKILL.md). Do not simulate native hooks or run another lifecycle.
- In ChatGPT Chat or connector-only mode, announce each repository skill actually read and selected for use before applying its guidance to task work. Follow the Chat adapter's disclosure rules at start, resume, skill changes and handoff.
- The delivery policy routes applicable repository standards and runbooks. Read the relevant sections before acting, including [CI procedures](docs/engineering/ci-runbook.md) for pipeline work and [server instructions](server/AGENTS.md) for server changes.
- Repository rules, explicit maintainer approval and required verification remain binding even when a native profile omits a stage. Do not treat historical plans or generated engine records as policy.

## Repository requirements

- The [Taskmigo specification](https://github.com/taskmigo/specification) is authoritative for product and system behavior; consult it whenever work depends on or changes that behavior.
- Keep changes focused and preserve unrelated work. Follow the CI runbook's problem-scoped commit ownership; squash temporary/mechanical repairs into their owning problem.
- Keep exactly one Flyway SQL schema file per application major version. While the application remains on major version 1, amend `V1__schema.sql` rather than adding a migration for feature work. Start a new Flyway schema file only on a new application major version. Database ownership tests and build tooling must preserve this invariant.
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for persistence, verification, contribution and PR requirements. Read the applicable contribution guidance and [.github/pull_request_template.md](.github/pull_request_template.md) from the target branch before creating/updating a PR. Keep title, body and checklist current and mark only satisfied items.
- Run required verification sequentially. Required local and current-head CI checks must pass before work is complete. Follow the CI runbook to diagnose current failures, batch fixes, and reverify; report an external blocker or pending evidence explicitly without claiming completion.

## Loop control and readability

- Choose loop control for readability, maintainability and DX, not blanket prohibitions on `continue` or `break`.
- Use early, obvious `continue` guard clauses close to the condition when they reduce nesting and keep the main path linear. Avoid scattered, deeply nested or labeled jumps; extract a helper or restructure when several skip paths are hard to reason about.
- Use `break` when early termination materially clarifies intent over sentinel flags, extra state or nesting. Keep a small number of obvious exits near their conditions. Avoid scattered, deeply nested or labeled breaks or shortening code for its own sake; restructure the loop or extract a helper when exits become hard to trace.
- Remove redundant `UnnecessaryContinue` and `UnnecessaryBreak` findings without replacing useful guard clauses or early exits with artificial state or extra nesting solely to satisfy a style preference.
