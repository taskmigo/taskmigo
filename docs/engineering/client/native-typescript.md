---
type: Engineering Standard
title: "Native TypeScript"
description: "Native TypeScript tooling and client verification policy."
tags:
  - client
  - typescript
---

# Native TypeScript

Client and E2E use the same pinned TypeScript 7.1 release. Use the repository's [pinned Node and pnpm](../../../CONTRIBUTING.md#development-environment) and install each workspace from its frozen lockfile.

## Typechecking and project boundaries

- `pnpm --dir client typecheck` generates Next.js route declarations and checks the client solution with `tsc --build`. Next.js regenerates `next-env.d.ts` and `.next/types` on a clean checkout. These are local outputs.
- `pnpm --dir e2e typecheck` generates the fixture contracts from the checked-in OpenAPI snapshot with Orval and checks them with the Playwright configuration, SDK and specs. The workspace uses NodeNext resolution and names the Node ambient package. The DOM library describes Playwright callbacks evaluated in the browser.
- `client/tsconfig.base.json` owns the common compiler policy and bundler resolution. `client/tsconfig.react.json` adds JSX and browser APIs. The web application owns its private `#/*` subpath imports in `package.json` and Next ambient types. Authorization owns Vite's client declarations. Its Vite config has a separate Node.js project. Auth, Config and Foundation explicitly use Node types. UI, Shadcn and root test tooling have their own projects. The client workspace owns the shared test runner and React declaration packages.
- The client solution lists independent projects. The package exports point to source and the applications bundle that source directly. The solution can reuse `.tsbuildinfo` on subsequent checks and produces no JavaScript or declarations. App-to-package project references would require composite declaration output. A native compiler probe rejected a direct app-to-package reference to a standalone `noEmit` project with TS6306 and TS6310.

## Application-local imports

The Web package maps `#/*` to `./src/*` in its manifest. Use an explicit source extension, for example `#/routes.ts` or `#/features/ticketing/tickets/Tickets.tsx`, so the target identifies an exact file rather than depending on extension or directory-index probing. The pinned Node supports the `#/` prefix, and TypeScript uses native package imports with bundler module resolution. The Web project enables `allowImportingTsExtensions` because it inherits `noEmit`: the compiler checks the source while Next and Vitest handle transpilation. Without this option, the native checker rejects explicit `.ts` and `.tsx` specifiers with TS5097 even when they resolve successfully. This does not relax strict typechecking. Next and Vitest consume the same mapping; there is no parallel TypeScript paths or Vitest alias configuration. Keep relative imports for nearby modules and use public `@taskmigo/*` exports across workspace package boundaries. A `#/` import is scoped to its importing package and is not a cross-package alias. The E2E package exposes only its SDK entry through the exact native mapping `"#/sdk": "./sdk/index.ts"`; tests use that specifier rather than importing SDK internals. Because the alias resolves directly to a TypeScript file without exposing its extension in the specifier, E2E retains its existing NodeNext compiler settings. Keep the auth facade (`#/internal/server/auth/index.ts`) lint guard and its negative CI probe aligned with the native specifier.

## Compiler policy

Compare [client](../../../client/tsconfig.base.json), [React](../../../client/tsconfig.react.json) and [E2E](../../../e2e/tsconfig.json) settings. TypeScript 7 checks side-effect imports by default, starts with an empty ambient package list and includes iterable declarations in DOM. Client bundler resolution inherits the compiler's interop behavior. See the [TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/) and [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) release notes and [TypeScript 6 configuration changes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html).

Independent and combined checks at [the migration baseline](https://github.com/taskmigo/taskmigo/commit/b7a07ff6c03a193821bf4d466c8b96f8a303a463) found 7 client diagnostics for unchecked indexed access and 11 client plus 8 E2E diagnostics for index-signature access. The other source flags passed in isolation. The implementations now correctly declare fixed coordinate pairs, guard the indexed color lookup and use literal index access for environment, dataset and unstructured data keys.

ES2022, ES2023 and ES2025 each passed on the historical migration baseline client with DOM libraries. The target depends on where the code runs. The compiler does not emit JavaScript or polyfill APIs, so `lib` is what keeps an unavailable built-in out of the source:

- **Browser code** uses the values in `client/tsconfig.base.json`: ES2024, the newest edition that the minimum browsers cover. Two rare ES2024 APIs are exceptions that the compiler still accepts: Firefox gained resizable `ArrayBuffer` in version 128 and `Atomics.waitAsync` in version 145.
- **Node.js code** uses the values in `client/tsconfig.node.json`: ES2026 plus the ESNext libraries that the pinned Node implements, such as Temporal. It leaves out `ESNext.Iterator` and `ESNext.Promise`, which Node 26 lacks. `Math.sumPrecise` is the one ES2026 API that Node 26 lacks but the compiler accepts. E2E uses the same list. Review it when the pinned Node changes.

Two workspaces hold both kinds of code, so the solution checks each of them twice:

- **Web:** `tsconfig.json` covers everything with the Node.js library, because Next.js reads only this file. `tsconfig.browser.json` checks the same source again with the browser library, except for the server parts: `internal/server`, API routes, pages, layouts, the proxy and instrumentation. A file that belongs to neither group counts as browser code. Browser code must not import `internal/server`; a page or layout passes a Server Action to a client component as a prop.
- **Foundation:** `tsconfig.json` covers everything, and `tsconfig.browser.json` leaves out `src/node` and the tests.

Editors use `tsconfig.json`, so a built-in that browsers lack is reported by `pnpm typecheck` rather than while typing. Browser-facing projects retain DOM declarations, which are not limited to the supported browsers. Check DOM and Worker APIs against the minimum browsers before adopting them. Bundler output targets stay with [Next.js](https://nextjs.org/docs/architecture/supported-browsers) and [Vite](https://vite.dev/config/build-options.html#build-target). Tailwind has its own [compatibility requirements](https://tailwindcss.com/docs/compatibility). E2E runs on Node 26. Checks that omitted DOM at each earlier E2E target reported missing Playwright types such as `HTMLElementTagNameMap`.

### Browser support policy

[`.browserslistrc`](../../../client/.browserslistrc) defines fixed minimum browser versions for both hosts: Chrome and Edge 125+, Firefox 127+, Safari 17.5+ and Safari on iOS/iPadOS 17.5+. They are a snapshot of [Baseline Widely available](https://web.dev/baseline), taken on 2026-12-23 with this command:

```bash
pnpm dlx browserslist --mobile-to-desktop "baseline widely available"
```

The file is the unchanged output of the command, and the lowest version of each browser is its minimum. Chrome and Firefox for Android have the same minimums as on desktop. Take a new snapshot every six months in an explicit maintenance PR: replace the whole list and update `browserslist` and `caniuse-lite` in the lockfile. If the installed `caniuse-lite` does not know a listed version, Next.js silently uses its default browsers; Client CI tests for this. Browser database updates must not change the declared minimums.

Next.js reads the workspace Browserslist configuration; the [Authorization Vite config](../../../client/hosts/authorization/vite.config.ts) derives its production `build.target` from the same file with `browserslist-to-esbuild`. These targets address syntax transformation, not native API polyfills or every CSS feature. Check new runtime APIs (including Worker APIs) against the minimums and Tailwind's compatibility requirements. Existing Client CI builds both hosts and checks the target mapping. Browsers below the floor are not actively supported; no user-agent blocking or legacy bundle is introduced.

CI tests two sets of browsers. The minimum set is Chromium 125, Firefox 127 and WebKit 17.4, because no Playwright release bundles WebKit 17.5; the modern set is what the current Playwright release bundles. [Client CI](../../../.github/workflows/client.yaml) runs the same component tests on both, each job in the Playwright Docker image that contains its browsers. Each minimum job first installs the Playwright version of its image, so every browser runs with the release that supports it. E2E uses only the modern Chromium, because the Playwright release that bundles Chromium 125 lacks APIs that the scenarios need. Chromium stands in for Edge, and WebKit for Safari and iOS; Playwright's builds are not the branded browsers. Visual tests and the adaptive color check also use only the modern set, and so do local tests by default.

Firefox 127 needs two exceptions:

- Base UI checkboxes, switches and radios do not respond there without [`@taskmigo/ui/firefox-128-click-workaround`](../../../client/packages/ui/src/firefox-128-click-workaround.ts). Each host imports it first in its page entry point.
- It lacks CSS relative colors, so text with an adaptive color uses the foreground color.

In Firefox 127 only, the component tests also turn off `network.http.rcwn.enabled`. With it, this version asks its cache and the network at the same time, and sometimes takes a `304 Not Modified` answer for an empty module, so an import fails ([#659](https://github.com/taskmigo/taskmigo/issues/659)). The Vite test server makes Firefox revalidate every module, so almost every import is exposed to it. Production is not affected: hashed files are `immutable`, and pages and API answers are `no-store`, so Firefox never gets a `304` there. The current Firefox keeps its default, because CI has not shown the failure there. The Vitest configuration recognizes Firefox 127 by the Playwright release that bundles it.

To change a minimum, update Browserslist, the browser projects' compiler `target` and `lib`, and the job matrix in Client CI together, and remove the exceptions that are no longer needed.

### Upstream declaration checks

The E2E, Config, Foundation, Shadcn and root test projects check third-party declarations. Projects that consume the declarations below set `skipLibCheck: true`. Their own source remains checked.

| Consumer                  | Pinned dependency and diagnostic                                                                                                                                                                                    | Upgrade path to evaluate                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web                       | Next.js 16.5.1 expects React DOM declarations for `PostponedState` and `resume` (TS2694, TS2305), plus `PromiseWithResolvers` (TS2304 with ES2022). The Web project also consumes OpenID Client and React Colorful. | Published React DOM declarations 19.2.0 include the missing React names. Evaluate the React type pair and browser support before changing the declared library surface. |
| Auth and Web              | OpenID Client 6.8.7 has TS2420 under exact optional types. The `Configuration` getter allows `undefined`, while the optional `ConfigurationProperties[customFetch]` member excludes it when present.                | The published 6.9.1 interface explicitly permits `undefined`. Verify the OIDC flows before changing the runtime dependency.                                             |
| UI, Authorization and Web | React Colorful 5.6.1 refers to the removed global React `JSX` namespace (TS2503).                                                                                                                                   | The published 5.9.0 HexColorPicker declaration uses `React.ReactElement`. Validate the color picker and approved visual baselines as part of an upgrade.                |

## Tooling and editors

Next.js runs the [workspace TypeScript CLI](https://nextjs.org/docs/app/api-reference/config/next-config-js/useTypeScriptCli) in production builds. The Vite build, Vitest and Playwright execute transpiled TypeScript. The native typechecks cover their source separately. Oxlint's type-aware lint rules use the pinned native `oxlint-tsgolint` integration. Orval generates TypeScript from OpenAPI for the native compiler to check.

In VS Code, install the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview), enable TypeScript 7 and use `"js/ts.tsdk.path": "./client/node_modules/typescript"` when opening the repository root to select the pinned SDK. A direct 7.0.2 language-server session resolved a Foundation definition, returned cross-file rename edits and reported a deliberate TS2322 in an unsaved overlay. The Web completion added an import from `next/server`. The direct probe establishes those scenarios. Editor UI behavior and broader auto-import coverage remain unverified.

The Next compiler plugin entry in the web config is a JavaScript language-service plugin. The [7.0 native server does not load legacy JavaScript plugins](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#typescript-and-embedded-languages). In the native probe a server component using `useState` did not report the Next plugin's 71001 diagnostic. Generated route declarations and Next production validation still run through their normal entry points.

## Compiler API

TypeScript 7.1 ships a compiler API in separate entry points such as `typescript/sync`, `typescript/fs` and `typescript/ast`. `pnpm --dir client test:sdk-dx` uses it to verify which completions an SDK consumer sees: it lays an example over a source file in memory and asks the language service of the owning project. Use this API for new repository tooling that needs syntax or types, rather than driving `tsc --lsp` by hand. Declare API and snapshot objects with `using`, because they hold memory in the native process.

## Dependency and regression checks

The Mise workflow uses pnpm's lockfile-only dependency graph for Client and E2E. It requires the same stable TypeScript 7 pin, fails for an additional compiler version even under an npm alias, and rejects selected known legacy Compiler API dependencies. The pinned Shadcn CLI uses its own transitive `ts-morph` with a bundled TypeScript copy for component maintenance. The applications use the published Shadcn CSS export and the checked-in components. The lockfile check cannot inspect JavaScript bundled by a third party.

The existing Oxlint architecture probes and Shadcn source integrity check remain part of Client CI. Frozen installs, the visual fixture tests and the E2E typecheck protect the generated-OpenAPI consumer boundary. The OpenAPI snapshot and Orval inputs are unchanged.

## Performance

The benchmark series used Next.js 16.3.3. The CLI migration benchmark used five measurements per tool after warm-up on the same CI runner. The totals add the six command medians. [Migration benchmark run](https://github.com/taskmigo/taskmigo/actions/runs/48595950858)

| Command                    | Before migration (ms) | After migration (ms) |
| -------------------------- | --------------------: | -------------------: |
| Client lint                |                12,094 |                3,657 |
| Client cold typecheck      |                 4,105 |                1,270 |
| Client format              |                 1,763 |                  565 |
| Root format including Java |                 6,722 |                4,032 |
| OpenAPI generation         |                   983 |                  982 |
| E2E cold typecheck         |                 3,870 |                1,334 |
| Sum                        |                29,537 |               11,840 |

### Native checker and builder settings

The Work Linux host exposed nine logical CPUs. Both source trees used the same TypeScript 7.0.2 binary version, Node 26.7.0 and pnpm 11.24.0. Next route types and Orval contracts were generated before timing. Each mode had one warm-up and six sequential measurements. The order rotated and reversed across rounds, and baseline and hardened runs alternated. The benchmark kept the installed dependencies and filesystem cache warm. It disabled compiler incrementality for standalone checks and removed client project build info before each cold solution check. The table reports median wall milliseconds and median per-process peak resident memory in MiB.

| Mode            | Client baseline ms / MiB | Client projects ms / MiB | E2E baseline ms / MiB | E2E hardened ms / MiB |
| --------------- | -----------------------: | -----------------------: | --------------------: | --------------------: |
| Default         |          2,599.1 / 400.6 |          5,557.6 / 925.1 |       1,690.8 / 374.6 |       1,541.8 / 384.6 |
| 1 checker       |          2,006.1 / 342.9 |          4,692.6 / 722.9 |       1,637.3 / 310.9 |       1,649.2 / 317.5 |
| 2 checkers      |          1,944.6 / 370.8 |          5,359.1 / 898.7 |       1,448.5 / 358.0 |       1,394.7 / 353.6 |
| 4 checkers      |          1,925.1 / 415.8 |          5,376.4 / 958.1 |       1,540.5 / 381.3 |       1,698.8 / 388.9 |
| 8 checkers      |          2,305.1 / 475.7 |        6,615.2 / 1,046.3 |       1,885.0 / 439.3 |       2,031.1 / 442.1 |
| Single-threaded |          1,755.6 / 334.5 |          5,998.4 / 487.1 |       1,714.2 / 320.8 |       2,034.0 / 321.6 |
| 2 builders      |                    — / — |          4,957.9 / 676.4 |                 — / — |                 — / — |
| 4 builders      |                    — / — |          5,620.9 / 963.5 |                 — / — |                 — / — |

A single checker reduced cold client solution time from 5.56 to 4.69 seconds and peak RSS from 925.1 to 722.9 MiB. It was faster in all six paired rounds, so the Client CI typecheck requests one checker. Two builders used less memory and took longer than one checker. Four builders used more time and memory. E2E keeps the default checker count. Two checkers had a lower median but won only two paired rounds. The Next build invokes the compiler separately.

The independent client checks cost more on a cold run because the apps and packages have overlapping source and declaration graphs. The warm raw client solution took 120.4 ms and 44.9 MiB. In a separate alternating warm run, the raw baseline and hardened client checks took 959.2 and 169.0 ms. The full `pnpm typecheck` command took 1,224.6 ms on the baseline and 1,647.4 ms on the hardened checkout, including Next generation in the hardened command. The full command figures include process startup.
