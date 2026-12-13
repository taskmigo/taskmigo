# @taskmigo/ui

Taskmigo's public React component API. Re-export unmodified primitives from `@taskmigo/shadcn`; compose product-specific components only when needed. The shared theme owns semantic tokens and shared source registration, not application or test directory knowledge. Each application owns Tailwind compilation and its application-specific sources.

Both Next.js and Vite applications import this package directly and execute React. The authorization application owns its native form; Spring Security owns authentication, CSRF and OAuth. The initial static-rendering comparison fixture has been removed in favor of testing the actual browser application.

Use `FormInput`, `FormSelectTrigger` and `Button` for standard workspace forms, filters and related actions. The public Button uses four sizes (xs, sm, md, lg); md is the default size. Use iconOnly for a square control with the same size scale. Coarse-pointer controls grow to actual 44px minimum bounds. Keep upstream Shadcn Base UI untouched. The 48px login control and icon-only actions retain their mapped specialized sizing. Use Base UI Select for filters and form selections, including required validation and FormData serialization.

The [required component mapping](../../../DESIGN.md#required-component-mapping) is the single source of truth for choosing primitives, compositions, variants and approved native exceptions. Do not duplicate the mapping in package documentation. Add missing upstream components and public exports before consuming them; do not silently replace approved shell compositions.

For navigation, use `linkButtonVariants` or `formLinkVariants` on a real Link. These use the Shadcn button variants without changing the link role. For Popover and Sheet triggers, compose with Base UI `render`. Do not reintroduce Radix compatibility props.

For configurable appearance colors, compose the public Shadcn `Badge` with `className="adaptive-color"` and `style={appearanceColorStyle(color, "card")}`. Choose the semantic token of the actual opaque surrounding surface (default `background`; also `card`, `muted`, or `secondary`). The helper validates the persisted opaque OKLCH input and assigns CSS variables only; the shared stylesheet uses native `color-mix()`, relative OKLCH and `light-dark()`. No theme hook, computed-style lookup or JavaScript color conversion is required. Missing or invalid input uses the neutral default. The native CSS class intentionally supplies the appearance colors over primitive defaults. Cross-browser pixel tests enforce contrast on the supported theme surfaces. See [Colors](../../../DESIGN.md#colors).

Read-only Markdown uses Streamdown in static mode with its native Tailwind styles and the existing shared Shadcn semantic CSS variables. The shared theme registers the installed Streamdown distribution using its [documented Tailwind v4 setup](https://streamdown.ai/docs/getting-started#tailwind-v4). Do not duplicate tokens or override components for styling. Lexical's public node theme maps the existing editable nodes to Tailwind utilities and shared semantic tokens; keep editor presentation independent of Streamdown internals. Only URL and remote-image privacy behavior is customized; browser checks verify native styles, theme inheritance and responsive overflow.

The visual editor uses one typed Markdown command registry for the slash picker, block actions and selection formatting. Only commands with verified Markdown representations are exposed; preserve unsupported source in Markdown mode. Use Lexical's public node and typeahead APIs and shared Shadcn controls; avoid a second editor document model.

## Source organization

Group first-party components, models, hooks, styles and tests by feature (`markdown/`, `colors/`, `forms/`, `credentials/`, `branding/`). Keep feature entry points explicit; expose supported names through the existing package root. Import implementation files directly within a feature to avoid barrel cycles. Re-export unmodified Shadcn primitives from the package root. Do not create generic components, hooks or utilities directories for feature-specific code.
