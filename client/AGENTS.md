# Client instructions

- Read [DESIGN.md](../DESIGN.md) before designing or changing user-facing UI. Use its semantic tokens, component guidance and responsive/accessibility requirements; do not invent conflicting conventions.
- Preserve product behavior, authorization and authentication boundaries. The design reference does not override the Taskmigo specification.
- When changing the design reference, validate it from the repository root with `npx @google/design.md lint DESIGN.md` and inspect the findings. Use the pinned CLI version in the Markdown workflow for reproducible CI.
- Follow the [UI testing and visual baseline policy](../docs/design/README.md). Commit real lossless WebP screenshot candidates for every affected screen and component; never accept or rewrite a baseline without independent human approval of the exact revision.

- Use the `@taskmigo/ui` public component API. Keep `@taskmigo/shadcn` upstream-managed; only `@taskmigo/ui` may import it. Re-export upstream defaults instead of adding wrappers, and compose Taskmigo-specific patterns outside the vendored package. Never change vendored styles or behavior outside an audited upstream upgrade.

- Authorization screens in `apps/authorization/` use the same public React UI API as the Next.js app. Keep Thymeleaf limited to server-owned context in the built Vite HTML entry; React owns the form and presentation; never duplicate credential components in static templates or move security decisions into React.

- Applications under `apps/` own their manifests, source and build outputs. Keep reusable primitives in `packages/`, not in an application. Gradle consumes the built authorization artifact and must not invoke or inspect frontend internals.

- Visual testing runs the real production application entry points, routes, components and session flow. Mock only backend HTTP responses using test-only fixtures; never create a second application, alternate route tree, or preview condition in production UI.

- Prefer official MSW ecosystem packages for HTTP fixtures (`@msw/source` from the committed OpenAPI snapshot and `@msw/serve` for a standalone mock server). Use a maintained OIDC provider for test authentication instead of implementing token issuance or PKCE yourself. Generate contracts at test typecheck time; keep visual scenario overrides deterministic.
