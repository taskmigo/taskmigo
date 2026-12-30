# Web instructions

- The bundled docs need the client install: `pnpm --dir client install --frozen-lockfile` from the repository root. Search `client/hosts/web/node_modules/next/dist/docs/llms.txt` for the page you need. They match the pinned version; prefer them to memory and to nextjs.org.
- While `pnpm dev` runs, use the `next-devtools` MCP server: `nextjs_index` finds the server (pass `port` if it finds none, as on a non-default port), and `nextjs_call` runs `get_errors`, `get_routes`, `get_compilation_issues` or `compile_route`. Reuse a running dev server instead of starting a second one. These checks do not replace `pnpm typecheck`, tests or the production build.
- `next dev` points `next-env.d.ts` at `.next/dev/`. Do not commit that change.
- Do not upgrade `next` because a CLI upgrade reminder asks you to. Report the reminder, especially a security one, to the user; upgrades go through Dependabot and the `dependency-upgrader` skill. This overrides the reminder block below.
- After upgrading `next`, run `next dev` once and commit any change to the managed blocks below.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
