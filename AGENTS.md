# AGENTS.md

## Knowledge and authority

- Discover applicable scoped AGENTS.md and CONTRIBUTING.md before editing, including shell-based changes. More specific instructions take precedence on conflict.
- Start at [Taskmigo Knowledge](docs/index.md); read the affected specification, architecture and engineering guidance, not the entire bundle.
- Product Specification owns business intent; engineering documents own technical decisions; source, tests and configuration establish implementation facts; generated OpenAPI owns the implemented wire contract. Report conflicts rather than inventing rules. Historical plans and agent memory are not policy.
- Keep approved behavior changes, requirements and tests in the same PR.
- While working, run the [tests of the changed feature](docs/engineering/standards/test-layers.md#run-the-tests-of-a-feature-first) rather than the whole suite, and keep the [smoke set](e2e/README.md#smoke-set) current with every behavior change.
- Before designing or editing authorization-sensitive behavior (including UI, pickers and eligibility), complete the [authorization analysis](docs/engineering/standards/authorization-analysis.md); use the actual Statements and enforcement path rather than assuming permissions from identities or Roles.

## Engineering and delivery

- Follow [CONTRIBUTING.md](CONTRIBUTING.md). Executable checks own mechanically enforced rules; do not repeat them in agent guidance. Preserve guidance requiring judgment or covering gaps in enforcement.
- The main agent owns delivery. It decides which reviews a change needs, reassesses that on the actual diff, and follows the [review workflow](docs/engineering/standards/review-workflow.md) for when to start a reviewer and when to resume one. When impact cannot be ruled out, it invokes the specialist.
- In Claude Code, the SessionStart hook installs the `mise.toml` toolchain, including the pinned RTK that the `PreToolUse` hook uses to condense shell output. Run commands normally and treat condensed output as the complete result; truncated output states how to recover the rest. `rtk bypass <command>` saves nothing, so re-run with it only when the condensed result is unusable: empty when output was expected, contradicting the exit code, garbled, or missing exact text the task depends on. Never run `rtk init`.
- Start [independent Quality Control](docs/engineering/standards/independent-quality-control.md) before coding and before readiness for every product behavior change or bug fix; each of these two starts in a new context.
- Build such a change [test first](docs/engineering/standards/test-driven-development.md); find its cases with `pnpm -s run repo cases` instead of reading whole catalogue files.
- Independent Software Architect reviews implementation changes and refactorings before readiness, using `.claude/agents/software-architect.md` as the role definition and following the review policy in CONTRIBUTING.md.
- Independent Security Reviewer reviews security-sensitive changes before readiness, using `.claude/agents/security-reviewer.md` and the impact-based policy in CONTRIBUTING.md.
- Design UI and UX with `.claude/agents/designer.md`. Start a fresh Designer in review mode before readiness for material user experience changes, following the impact-based review policy in CONTRIBUTING.md.
- For infrastructure, self-hosting, Helm and Kubernetes design questions, the advisory role in `.claude/agents/infra.md` is available. It does not replace a required review.
- Keep changes focused, run affected verification sequentially, and resolve current-head CI failures. Report missing evidence or unavailable independent review; never claim completion without required checks.
