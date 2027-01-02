# pnpm packages

The root, `client/`, `design/`, `e2e/` and `visual/` each have their own lockfile. Run commands from the boundary, after `pnpm install --frozen-lockfile`, so they reflect the lockfile.

## Versions and companions

| Question | Command |
| --- | --- |
| What is the newest release? | `pnpm view <package> version` |
| What does the target require? | `pnpm view <package>@<version> peerDependencies dependencies engines` |
| What depends on it here? | `pnpm why <package> -r` |
| Which peers are unmet afterwards? | `pnpm peers check` |

| Dependency | Coupling |
| --- | --- |
| `playwright`, `@playwright/test` | One version in `client/`, `e2e/`, `visual/`, the `ui-visual.yaml` container and the current-browser entries of the `client.yaml` matrix. Older matrix entries test minimum browsers and stay. |
| Browserslist, compiler `target` and `lib`, CI browser matrix | Change together, see [native TypeScript](../../../../docs/engineering/client/native-typescript.md). A tool upgrade does not raise a minimum browser by itself. |
| `shadcn` | The CLI version is repeated in `packages/shadcn/upstream.json` and `scripts/check-shadcn.mjs`. Regenerate through the [procedure](../../../../client/packages/shadcn/README.md). |
| `antlr4`, `unicode-segmenter` | Follow ANTLR and ICU4J in [server.md](server.md). |
| A package in `patchedDependencies` | The patch is keyed to one version: drop it if fixed upstream, else port it and keep its comment true. |
| `@types/node`, `engines`, `packageManager` | Follow Node and pnpm in [platform.md](platform.md). |

A new transitive install script needs a decision in `allowBuilds`.

## Deprecations

- `pnpm install` lists deprecated packages: replace a direct one, name the parent of a transitive one.
- Neither the compiler nor `pnpm lint` reports every `@deprecated` API: search for the symbols the notes name.
- The `skipLibCheck` table in [native TypeScript](../../../../docs/engineering/client/native-typescript.md) lists workarounds an upgrade may remove.

## Checks

| Boundary | Checks |
| --- | --- |
| Root | `pnpm run format:check`, `pnpm run repo test`, `node --test .github/policy/*.test.mjs` |
| `client/` | `pnpm check:shadcn`, `pnpm lint`, `pnpm typecheck`, `pnpm test:sdk-dx`, `pnpm test`, `pnpm build`, `pnpm build:authorization`, `pnpm storybook:build` |
| `e2e/` | `pnpm typecheck`, `pnpm diagnostics:test`, the E2E run on the pull request |
| `design/` | `pnpm test`, `pnpm check`, the Design run on the pull request |
| `visual/` | `pnpm typecheck`, `pnpm test`, the UI Visual run on the pull request |

Rendering differences follow [visual baseline approval](../../../../docs/design/README.md).
