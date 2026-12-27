# AGENTS.md

## Knowledge and authority

- Discover applicable scoped AGENTS.md and CONTRIBUTING.md before editing, including shell-based changes. More specific instructions take precedence on conflict.
- Start at [Taskmigo Knowledge](docs/index.md); read the affected specification, architecture and engineering guidance, not the entire bundle.
- Product Specification owns business intent; engineering documents own technical decisions; source, tests and configuration establish implementation facts; generated OpenAPI owns the implemented wire contract. Report conflicts rather than inventing rules. Historical plans and agent memory are not policy.
- Keep approved behavior changes, requirements and tests in the same PR.

## Engineering and delivery

- Follow [CONTRIBUTING.md](CONTRIBUTING.md). Executable checks own mechanically enforced rules; do not repeat them in agent guidance. Preserve guidance requiring judgment or covering gaps in enforcement.
- In Claude Code and local Codex CLI, the session-start hook installs the `mise.toml` toolchain, including the pinned RTK used by each agent's Bash pre-tool hook to condense shell output. Local Codex loads project hooks and MCP servers only after the repository is trusted. Codex Cloud does not load project-local hooks or MCP servers; configure its environment with `.codex/codex-cloud-setup.sh` and prefix commands with `mise exec -- rtk` to condense output. Local Codex does not inherit shell activation from its startup hook, so prefix commands with `mise exec --` when they need repository-pinned tools. Run commands normally otherwise and treat condensed output as the complete result; truncated output states how to recover the rest. `rtk bypass <command>` saves nothing, so re-run it only when the condensed result is unusable: empty when output was expected, contradicting the exit code, garbled, or missing exact text the task depends on. Never run `rtk init`.
- Start fresh [independent QC](docs/engineering/standards/independent-qc.md) before coding and before readiness for every product behavior change or bug fix.
- Start fresh independent SA before readiness for implementation changes and refactorings, using `.claude/agents/sa.md` as the role definition and following the review policy in CONTRIBUTING.md.
- Keep changes focused, run affected verification sequentially, and resolve current-head CI failures. Report missing evidence or unavailable independent review; never claim completion without required checks.
