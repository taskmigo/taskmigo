# Client instructions

- Read [DESIGN.md](../DESIGN.md) before designing or changing user-facing UI. Use its semantic tokens, Required component mapping, and responsive/accessibility requirements; do not invent conflicting conventions. For every UI proposal and review identify the route, UI element, mapped Shadcn primitive, public composition, variant, size, and states. Add missing mapped upstream primitives through the shared packages before use; update DESIGN.md for unmapped reusable patterns. Do not use handmade interactive substitutes.
- Use Ticket, Ticket Type, Ticket Field and Ticket Template consistently in UI copy, frontend names and domain documentation. Keep the approved `/work` route namespace; do not introduce a parallel domain synonym.
- Preserve product behavior, authorization and authentication boundaries. The design reference does not override the Taskmigo specification.
- Follow the [UI testing and visual baseline policy](../docs/design/README.md). Commit real lossless WebP screenshot candidates for every affected screen and component; never accept or rewrite a baseline without independent human approval of the exact revision.

- Follow the [upstream generation procedure](packages/shadcn/README.md) when adding or upgrading components. Re-export upstream defaults; keep Taskmigo-specific compositions in `@taskmigo/ui` and map them in DESIGN.md. Use shared button-variant classes for real navigation links. Applications may use official props and compose external page layout, but must not override primitive styling or interaction at usage sites.

- Authorization screens in `hosts/authorization/` use the same public React UI API as the Next.js app. Keep Thymeleaf limited to server-owned context in the built Vite HTML entry; React owns the form and presentation; never duplicate credential components in static templates or move security decisions into React.

- In Web, group features by business domain and colocate their components, queries, models and tests. Keep route-only presentation in `app/`, application shell/navigation in `app/_layouts/`, and Web implementation details in `internal/` (`runtime/` for browser lifecycle, `server/` for server-only authentication and BFF, `shared/` for Web-specific reusable modules); the framework-independent Kernel, Protocol and SDK live in `packages/`. Introduce subfolders only when ownership or complexity justifies them; shared components must not import business features.

- Name component files after their primary exported component. Keep related secondary components colocated.

- Deployable hosts under `hosts/` own their manifests, source and build outputs. Keep reusable primitives in `packages/`, not in an application. Gradle consumes the built authorization artifact and must not invoke or inspect frontend internals.

- Visual testing runs the real production application entry points, routes, components and session flow. Mock only backend HTTP responses using test-only fixtures; never create a second application, alternate route tree, or preview condition in production UI.

- Storybook (`pnpm storybook`) documents `@taskmigo/ui` components for developers. It is not an application and not a source of approved screenshots. Write stories only for `packages/ui`, beside the component; do not write stories for screens. A story shows a state; keep behavior assertions in browser tests.

- Prefer official MSW ecosystem packages for HTTP fixtures (`@msw/source` from the committed OpenAPI snapshot and `@msw/serve` for a standalone mock server). Use a maintained OIDC provider for test authentication instead of implementing token issuance or PKCE yourself. Generate contracts at test typecheck time; keep visual scenario overrides deterministic.
