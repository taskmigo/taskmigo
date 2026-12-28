# @taskmigo/ui

Taskmigo's public React component API. Re-export unmodified primitives from `@taskmigo/shadcn`; compose product-specific components only when needed. The shared theme owns semantic tokens and shared source registration, not application or test directory knowledge. Each application owns Tailwind compilation and its application-specific sources.

Both Next.js and Vite applications import this package directly and execute React. The authorization application owns its native form; Spring Security owns authentication, CSRF and OAuth. The initial static-rendering comparison fixture has been removed in favor of testing the actual browser application.

Use `FormInput`, `FormSelectTrigger` and `Button` for standard workspace forms, filters and related actions. The public Button uses four sizes (xs, sm, md, lg); md is the default size. Use iconOnly for a square control with the same size scale. Coarse-pointer controls grow to actual 44px minimum bounds. Keep upstream Shadcn Base UI untouched. The 48px login control and icon-only actions retain their mapped specialized sizing. Use Base UI Select for filters and form selections, including required validation and FormData serialization.

The [required component mapping](../../../DESIGN.md#required-component-mapping) is the single source of truth for choosing primitives, compositions, variants and approved native exceptions. Do not duplicate the mapping in package documentation. Add missing upstream components and public exports before consuming them; do not silently replace approved shell compositions.

For navigation, use `linkButtonVariants` or `formLinkVariants` on a real Link. These use the Shadcn button variants without changing the link role. For Popover and Sheet triggers, compose with Base UI `render`. Do not reintroduce Radix compatibility props.

For configurable appearance colors, compose the public Shadcn `Badge` with `className="adaptive-color"` and `style={appearanceColorStyle(color, "card")}`. Choose the semantic token of the actual opaque surrounding surface (default `background`; also `card`, `muted`, or `secondary`). The helper validates the persisted opaque OKLCH input and assigns CSS variables only; the shared stylesheet uses native `color-mix()`, relative OKLCH and `light-dark()`. No theme hook, computed-style lookup or JavaScript color conversion is required. Missing or invalid input uses the neutral default. The native CSS class intentionally supplies the appearance colors over primitive defaults. Cross-browser pixel tests enforce contrast on the supported theme surfaces. See [Colors](../../../DESIGN.md#colors).

Read-only Markdown uses a non-editable Lexical editor with the nodes and the theme of Visual mode (`markdown-theme.ts`), so a document looks the same in both. The two modes import Markdown differently: Visual mode accepts only what it can write back unchanged, while `markdown-reader.ts` converts the full CommonMark and GFM syntax tree to Lexical nodes. When you add a node to Visual mode, add it to the reader and to the markup comparison in `markdown-content.browser.test.tsx`. Both modes color code with Shiki. `markdown-code.ts` loads `markdown-highlight.ts` and Shiki when a document first shows a code block, and Shiki loads the grammar of a language when a document first uses it. The reader drops unsafe links, shows raw HTML as text, links to remote images instead of loading them, and gives each task a named, disabled checkbox.

The visual editor uses one typed Markdown command registry for the slash picker, block actions and selection formatting. Only commands with verified Markdown representations are exposed; preserve unsupported source in Markdown mode. Use Lexical's public node and typeahead APIs and shared Shadcn controls; avoid a second editor document model.

`DataTable` owns server-side paging, sorting, filtering and column visibility as native TanStack Table features (`rowPagination`, `rowSorting`, `columnFiltering`, `globalFiltering`, `columnVisibility`, all manual). The owner keeps the state (`state`, `rowCount`) and handles `onPaginationChange`, `onColumnVisibilityChange` and one `onSearchChange` that receives a new sort order, column filters and expression together; it may return a rejecting Promise to keep the applied search and the panel open. The Filter, Sort and Columns controls start at the left above the table and appear only with `toolbar` and the matching state and handler. Columns declare what the controls offer through `meta` (`label`, `filter`, `filterOnly`); a column without a `label` is not offered, `enableHiding: false` locks a column under Columns and `enableSorting: false` removes it from Sort. `toolbar` also takes `expression` (a second, application-supplied filter mode backed by the global filter), `defaultSort` and server-known `sortFields`. `subject` names the rows for accessible names, load messages and the footer total; `status` carries `loading`, `error` and `retry`. `renderCard` switches to a framed card with a tinted header and the pagination inside, and lists each row as a card below the `lg` breakpoint.

## Dialogs

A dialog is a function that you call and wait for. `useDialogs` gives you both kinds:

```tsx
const { open, confirm } = useDialogs();

const roles = await open(RolePicker, { selected });
if (roles) {
  onChange(roles);
}

const agreed = await confirm({ title, description, confirmLabel, cancelLabel });
```

`open` resolves to what the dialog closes with, and to `undefined` when the user dismisses it. `confirm` resolves to a boolean. Give `confirm` an `onConfirm`, a `pendingLabel` and a `failure` when it should wait for the work it starts: it closes when the work succeeds and shows the failure when it does not.

A component has one dialog open at a time, so a double press opens one. `isOpen` tells whether a dialog that this component opened is still open, for a control that is disabled or marked `aria-expanded` meanwhile.

A dialog component receives its `dialog` next to its own properties:

```tsx
function Rename({ name, dialog }: { name: string; dialog: DialogControl<string> }) {
  const [value, setValue] = useState(name);

  const save = async () =>
    dialog.run(async () => {
      await rename(value);
      dialog.close(value);
    });

  return (
    <Dialog {...dialog.root}>
      <DialogContent>
        …{dialog.error && <Alert variant="destructive">…</Alert>}
        <Button variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
          Cancel
        </Button>
        <Button disabled={dialog.pending} onClick={() => void save()}>
          Save
        </Button>
      </DialogContent>
    </Dialog>
  );
}
```

- `dialog.root` goes on `Dialog`, `AlertDialog` or `Sheet`.
- `dialog.run` runs one piece of work at a time. Until it settles, `pending` is true and nothing the user does closes the dialog. When it throws, the dialog stays open with `error` set, so show `error` in every dialog that uses `run`. `dialog.clearError` hides it, for example from `listeners.onChange` of a form.
- State in the component starts fresh on every opening; there is nothing to reset.
- The properties are those of the moment it opened. A dialog also closes when the component that opened it goes away.

`DialogProvider` holds the open dialogs and `DialogOutlet` shows them, once per application. A dialog reads React context at the outlet, so the outlet sits inside every provider that dialogs need. `DialogScope` is both in one, for tests. The content of every dialog contains one too, so a dialog that is opened from another one nests in it.

## Stories

Run `pnpm storybook` from `client/` to browse the components in light and dark appearance and in both theme colors. To add a component, create `Component.stories.tsx` beside it:

```tsx
import preview from "#storybook/preview";

import { Switch } from "./Switch";

const meta = preview.meta({ component: Switch, args: { "aria-label": "Required" } });

export const Off = meta.story();

export const Disabled = meta.story({ args: { disabled: true } });
```

Write one story per state that a developer needs to see. Pass spies from `storybook/test` as handlers. Run the stories as tests with `pnpm test --project storybook`; a story fails when it throws or breaks an axe-core rule. [Test layers](../../../docs/engineering/standards/test-layers.md) says what belongs in a browser test instead.

## Source organization

Group first-party components, models, hooks, styles and tests by feature (`markdown/`, `colors/`, `forms/`, `credentials/`, `branding/`). Keep feature entry points explicit. There is no package root export: every supported component has its own `index.ts`, in its feature folder or in `components/<name>/`, and a PascalCase key in `package.json` `exports`, for example `import { Button } from "@taskmigo/ui/Button"` and `import { Dialog } from "@taskmigo/ui/Dialog"`. This keeps heavy dependencies (CodeMirror, Lexical, react-colorful) out of any module that does not use them, which matters for dev-server and browser-test load. Add an `index.ts` and an `exports` key with each new public component. Use `index.ts` only for these public entry points, because browser tests pre-scan every one of them. Import implementation files directly within a feature to avoid barrel cycles. Re-export unmodified Shadcn primitives from such an `index.ts`. Do not create generic components, hooks or utilities directories for feature-specific code.
