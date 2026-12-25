# Client instructions

- Read [DESIGN.md](../DESIGN.md) before designing or changing user-facing UI. Use its semantic tokens, Required component mapping, and responsive/accessibility requirements; do not invent conflicting conventions. For every UI proposal and review identify the route, UI element, mapped Shadcn primitive, public composition, variant, size, and states. Add missing mapped upstream primitives through the shared packages before use; update DESIGN.md for unmapped reusable patterns. Do not use handmade interactive substitutes.
- Use Ticket, Ticket Type, Ticket Field and Ticket Template consistently in UI copy, frontend names and domain documentation. Keep the approved `/work` route namespace; do not introduce a parallel domain synonym.
- Preserve product behavior, authorization and authentication boundaries. The design reference does not override the Taskmigo specification.
- Follow the [UI testing and visual baseline policy](../docs/design/README.md). Commit real lossless WebP screenshot candidates for every affected screen and component; never accept or rewrite a baseline without independent human approval of the exact revision.

- Follow the [upstream generation procedure](packages/shadcn/README.md) when adding or upgrading components. Re-export upstream defaults; keep Taskmigo-specific compositions in `@taskmigo/ui` and map them in DESIGN.md. Use shared button-variant classes for real navigation links. Applications may use official props and compose external page layout, but must not override primitive styling or interaction at usage sites.

- Open dialogs with `useDialogs` from `@taskmigo/ui/Dialogs`; do not keep their open, pending or error state where they are opened. Use `confirm` for a yes-or-no question and `open` for every other dialog, and read [Dialogs](packages/ui/README.md#dialogs) before you write one. The exceptions stay with their trigger or layout: menus, popovers, the navigation drawer, and the field inspector that becomes a sheet on compact screens.

- Authorization screens in `hosts/authorization/` use the same public React UI API as the Next.js app. Keep Thymeleaf limited to server-owned context in the built Vite HTML entry; React owns the form and presentation; never duplicate credential components in static templates or move security decisions into React.

- In Web, group features by business domain and colocate their components, queries, models and tests. Keep route-only presentation in `app/`, application shell/navigation in `app/_layouts/`, and Web implementation details in `internal/` (`runtime/` for browser lifecycle, `server/` for server-only authentication and BFF, `shared/` for Web-specific reusable modules); the framework-independent Kernel, Protocol and SDK live in `packages/`. Introduce subfolders only when ownership or complexity justifies them; shared components must not import business features.

- In Web, build every form that submits entered values with TanStack Form and `Form` from `#/internal/shared/Form.tsx`; lint rejects a raw `<form>`. Follow [TicketTypeSettings.tsx](hosts/web/src/features/ticketing/ticket-types/TicketTypeSettings.tsx).
  - **Values:** the form owns them. Bind inputs with `form.Field` and derive the rest with `useSelector(form.store, …)` or `form.Subscribe`; do not copy values to `useState` or read `FormData`. `form.state` does not cause a render, so read it only in callbacks.
  - **Validation:** put rules about entered values in `validators.onChange` and disable the submit button with `canSubmit`. Repeat the rule as `onMount` when the empty form must not be submittable, or use only `onSubmit` when the message should wait for a submission. Keep native attributes such as `required`. Check a rule that needs data loaded outside the form while rendering, because validators run only when a value changes.
  - **Submission and server errors:** await `mutation.mutateAsync` in `onSubmit` and catch the rejection. Take pending and error from the mutation, and keep the entered values. When success opens another page, do that in the `onSuccess` of `mutateAsync`, which is skipped once the user has left, and keep the form disabled while `isPending || isSuccess`, so that nothing is created twice. In a dialog, do the work in `dialog.run` and take both from `dialog`. Do not put a server error in the form's errors: it would disable a retry with the same values. In a new form, clear it on the next edit with `listeners.onChange`. Do not send a secret through a mutation, because the query client keeps its variables.
  - **Reset:** `defaultValues` come from the saved data. After a save, update that data and then call `form.reset(saved)`; without the first step the next render brings the old values back. Cancel calls `form.reset()`.
  - **Unsaved changes:** call `useWarnBeforeLeaving(() => !form.state.isDefaultValue)`, and `release()` from `useUnsavedChanges` before navigating away after a save.
  - **Not for:** a control that saves at once, filters, pickers and editors that hand their value to a parent form, and native posts such as sign-in and sign-out.

- Name component files after their primary exported component. Keep related secondary components colocated.

- Deployable hosts under `hosts/` own their manifests, source and build outputs. Keep reusable primitives in `packages/`, not in an application. Gradle consumes the built authorization artifact and must not invoke or inspect frontend internals.

- Visual testing runs the real production application entry points, routes, components and session flow. Mock only backend HTTP responses using test-only fixtures; never create a second application, alternate route tree, or preview condition in production UI.

- Storybook (`pnpm storybook`) documents `@taskmigo/ui` components for developers. It is not an application and not a source of approved screenshots. Write stories only for `packages/ui`, beside the component; do not write stories for screens. A story shows a state; keep behavior assertions in browser tests.

- Prefer official MSW ecosystem packages for HTTP fixtures (`@msw/source` from the committed OpenAPI snapshot and `@msw/serve` for a standalone mock server). Use a maintained OIDC provider for test authentication instead of implementing token issuance or PKCE yourself. Generate contracts at test typecheck time; keep visual scenario overrides deterministic.
