---
type: Architecture
title: "Button component specification"
description: "Visual guide to Button appearance, sizing, usage and behavior."
tags:
  - ui
  - component
  - architecture
---

# Button

**Shadcn Component:** Button

Use Button to perform an action: save, create, cancel, retry or open a menu. Use a real Link to navigate. Button, CopyButton and the shared link/button variant helpers are available from the `@taskmigo/ui/Button` subpath.

## Visual anatomy

![Button anatomy: interactive container, optional icon, action label and conditional focus indicator. Icon-only actions require an accessible name.](assets/anatomy.svg)

## Dimensions and layout

![Default Button dimensions: intrinsic width, 12px horizontal padding, 8px gap, 16px icon, 14px medium label, 6px radius and 1px border. Height is 36px for precise input and at least 44px for coarse input. The actual control grows; there is no invisible hit area.](assets/dimensions.svg)

Keep the clickable area inside the control's actual bounds. Clicking surrounding empty space must not activate Button. The focus ring is decoration, not a larger clickable area.

Button labels occupy one line. Truncate overflow with an ellipsis rather than wrapping or growing the control's height. Preserve the full accessible name and keep icons visible.

### Sizes

![Four sizes: xs 24px, sm 32px, md 36px, lg 44px. The default size is md. Icon-only controls use the same sizes with a square layout. All touch controls have actual dimensions at least 44 × 44px.](assets/sizes.svg)

Use `md` for ordinary actions. Use `iconOnly` for a square control. Screen-specific sizing belongs to UI integration.

## Variants

![Seven variants with example actions: default Save changes, outline Cancel, secondary Continue, ghost Go back, destructive Delete, destructive-outline Delete, and link Learn more.](assets/variants.svg)

## Interaction

![Normal, hover, focus-visible, active and disabled states with example visual feedback. Focus-visible uses a 2px ring.](assets/states.svg)

The default variant uses the [design system's primary hover color](../../../../DESIGN.md#colors) for a subtle, theme-aware change in emphasis. The label retains its foreground color.

Use explicit `type` inside forms. Invalid and expanded controls also have conditional styling. Use `render` when composing a trigger.

### Saving and errors

![Action lifecycle: ready, pending, success or failure while the caller retains control of retry.](assets/async.svg)

![CopyButton clipboard states: idle, copying with an announced status, copied with a temporary success state, and failed until another attempt.](assets/copy-states.svg)

The feature owns its request, validation and failure message. Button receives the label and disabled state; it does not send requests or authorize operations. CopyButton is a separate clipboard composition with idle, copying, copied and failed states; success clears after two seconds and failure remains until the next attempt. It is omitted outside secure contexts. If clipboard writing fails inside a secure context, the error remains visible until another attempt.

## Accessibility

**Keyboard navigation:** Supported.

![Keyboard navigation: Tab and Shift+Tab move focus between enabled controls; Enter or Space activates the focused Button. A native disabled Button is skipped and cannot be activated. Focus is visible. Screen readers announce the accessible name, button role and relevant state.](assets/accessibility.svg)

- Icon-only buttons require an accessible name, such as Add field.
- Preserve readable contrast, visible focus and meaningful names and states. A disabled button may remain focusable when explicitly configured, but must never activate. Composite controls define their own focus and arrow-key navigation.

**Standards:** [WAI-ARIA APG Button Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/) — 2.1.1 Keyboard, 1.4.4 Resize Text, 1.4.10 Reflow, 2.4.7 Focus Visible, 1.4.3 Contrast (Minimum), 1.4.11 Non-text Contrast, 4.1.2 Name, Role, Value, and 2.5.5 Target Size (Enhanced; 44 × 44px, Level AAA guidance).

## Props

| Prop                          | Type / values                                                                            | Default                          | Description                                                                                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant`                     | `default`, `outline`, `secondary`, `ghost`, `destructive`, `destructive-outline`, `link` | `default`                        | Visual appearance and action emphasis.                                                                                                                                        |
| `size`                        | `xs`, `sm`, `md`, `lg`                                                                   | `md`                             | Control dimensions.                                                                                                                                                           |
| `iconOnly`                    | boolean                                                                                  | `false`                          | Square control with the same size scale as text buttons.                                                                                                                      |
| `children`                    | ReactNode                                                                                | —                                | Visible label, optional icon, or icon-only content.                                                                                                                           |
| `type`                        | `button`, `submit`, `reset`                                                              | `button`                         | Action behavior in a form.                                                                                                                                                    |
| `disabled`                    | boolean                                                                                  | `false`                          | Prevents activation.                                                                                                                                                          |
| `onClick`                     | MouseEventHandler                                                                        | —                                | Handles activation.                                                                                                                                                           |
| `aria-label`                  | string                                                                                   | —                                | Accessible name; required for icon-only content unless named by another mechanism.                                                                                            |
| `aria-labelledby`             | string                                                                                   | —                                | References elements that provide the accessible name.                                                                                                                         |
| `aria-describedby`            | string                                                                                   | —                                | References elements that describe the action.                                                                                                                                 |
| `focusableWhenDisabled`       | boolean                                                                                  | `false`                          | Allows focus while disabled without allowing activation.                                                                                                                      |
| `render`                      | ReactElement or render function                                                          | —                                | Composes Button with another element or component.                                                                                                                            |
| `nativeButton`                | boolean                                                                                  | `true`                           | Indicates whether the rendered element is a native button.                                                                                                                    |
| `className`                   | string                                                                                   | —                                | Additional classes for approved integration needs; preserve the component contract.                                                                                           |
| **Other native button props** | Standard React HTML button attributes and events                                         | Native defaults                  | Accepted directly as individual props, including `id`, `name`, `value`, `form`, `formAction`, `title`, `tabIndex`, `autoFocus`, focus/keyboard events, `aria-*` and `data-*`. |
| `CopyButton` `text`           | string or `() => string`                                                                 | **Required**                     | Text copied on activation. Function values are evaluated when copying.                                                                                                        |
| `CopyButton` `label`          | string                                                                                   | **Required**                     | Accessible name for the icon-only button.                                                                                                                                     |
| `buttonVariants`              | `{ variant?, size?, iconOnly?, className? }`                                             | default variant / md / false     | Returns shared variant and size classes for an element.                                                                                                                       |
| `linkButtonVariants`          | `(variant?, className?, size?, iconOnly?) => string`                                     | default / undefined / md / false | Returns button styling for a semantic link; it does not render a button role.                                                                                                 |

Loading is controlled through `disabled` and `children`; there is no separate loading prop.

## Architecture

![Button responsibilities and data flow. Application owns action, label, validation and async state. Button owns appearance and sizing. Browser and interactive surface own native activation and focus. CSS owns theme and media rules. Navigation helpers return classes for Link.](assets/architecture.svg)

Button owns visual variants, sizing and native activation. CopyButton is a distinct public composition because it owns the clipboard request lifecycle and announces its result. `buttonVariants` and `linkButtonVariants` return classes; they do not create components. Do not create style-only PrimaryButton, IconButton, LoadingButton, ResponsiveButton, ButtonIcon, ButtonLabel or useButton abstractions.

## Acceptance criteria

- Fine-pointer heights are 24, 32, 36 and 44px for xs, sm, md and lg. Omitting size selects md.
- All coarse-pointer sizes have actual bounds of at least 44 × 44px; icon-only controls are square.
- Clicking outside the control does not activate it.
- Tab and Shift+Tab reach enabled buttons in logical order; Enter and Space activate once. Native disabled buttons are skipped and do not activate; explicitly focusable disabled buttons remain non-activatable.
- `destructive-outline` stages a destructive step while `destructive` confirms it.
- CopyButton announces copying, success or failure; success resets after two seconds and failure remains until retry.
- Visible focus, accessible names, roles, states and applicable contrast requirements work across variants.
- The default variant uses the primary hover token in both themes and preserves at least 4.5:1 text contrast in normal and hover states.
- At narrow widths and enlarged text, long labels truncate with an ellipsis on one line, preserve the full accessible name, remain activatable, and do not cause horizontal overflow.
- Pending actions prevent duplicate submission; consumers can restore availability after failure.
