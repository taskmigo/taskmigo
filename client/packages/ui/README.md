# @taskmigo/ui

Taskmigo's public React component API. Re-export unmodified primitives from `@taskmigo/shadcn`; compose product-specific components only when needed. The shared theme owns semantic tokens and shared source registration, not application or test directory knowledge. Each application owns Tailwind compilation and its application-specific sources.

Both Next.js and Vite applications import this package directly and execute React. The authorization application owns its native form; Spring Security owns authentication, CSRF and OAuth. The initial static-rendering comparison fixture has been removed in favor of testing the actual browser application.

Use `FormInput`, `FormSelectTrigger`, `FormNativeSelect` and `FormButton` for standard workspace forms, filters and related actions. They share responsive control sizing without modifying upstream Shadcn Base UI. Retain the raw primitives for specialized compositions such as 48px login controls, navigation and icon-only actions. Native select keeps native validation and form serialization; use Base UI Select for controlled filters.

The [required component mapping](../../../DESIGN.md#required-component-mapping) is the single source of truth for choosing primitives, compositions, variants and approved native exceptions. Do not duplicate the mapping in package documentation. Add missing upstream components and public exports before consuming them; do not silently replace approved shell compositions.

For navigation, use `linkButtonVariants` or `formLinkVariants` on a real Link. These use the Shadcn button variants without changing the link role. For Popover and Sheet triggers, compose with Base UI `render`. Do not reintroduce Radix compatibility props.

For configurable appearance colors, compose the public Shadcn `Badge` with `className="adaptive-color"` and `style={appearanceColorStyle(color, "card")}`. Choose the semantic token of the actual opaque surrounding surface (default `background`; also `card`, `muted`, or `secondary`). The helper validates the persisted opaque OKLCH input and assigns CSS variables only; the shared stylesheet uses native `color-mix()`, relative OKLCH and `light-dark()`. No theme hook, computed-style lookup or JavaScript color conversion is required. Missing or invalid input uses the neutral default. The native CSS class intentionally supplies the appearance colors over primitive defaults. Cross-browser pixel tests enforce contrast on the supported theme surfaces. See [Colors](../../../DESIGN.md#colors).
