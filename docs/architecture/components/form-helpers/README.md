---
type: Architecture
title: "Form helpers and credential fields"
description: "Reusable public contract for form helpers and credential fields."
tags:
  - ui
  - component
  - architecture
---

# Form helpers and credential fields

Compose standard form field presentation and credential fields while leaving validation, submission and authentication to the owning form.

**Public exports:** `FormInput`, `FormSelectTrigger`, `LockedInput`, `SearchInput`, `CredentialFields`, `CredentialError`, and `formLinkVariants`. Public subpaths: `@taskmigo/ui/Form`, `@taskmigo/ui/Credentials`.

Shadcn Component: Input, Select, Label, Button, Alert.

## Visual anatomy

![Conceptual anatomy showing field label and control, search adornment, locked value, credential fields and submit, generic authentication error.](assets/anatomy.svg)

## Dimensions and layout

![Form fields are 36px high with a 44px coarse-pointer minimum; credential fields are 48px high. The figure is illustrative and not to scale.](assets/dimensions.svg)

FormInput and FormSelectTrigger use 36px height/minimum and 44px minimum for coarse pointers. Credential username/password and submit controls use 48px height. Field width follows the parent.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Parent form owns values and submission. LockedInput stays read-only but selectable/copyable. CredentialFields can be disabled; CredentialError gives a non-enumerating generic message. Ensure each standalone control has a label and visible validation description.

## Accessibility

Keyboard support: Inputs use normal Tab/Shift+Tab and text editing keys; Enter submits only within the owning form. Search and lock icons are decorative and do not replace labels. LockedInput is focusable, selectable and copyable but read-only. Credential username/password labels are associated with their controls; generic failure text does not identify which credential was incorrect.

## Props

| Prop                        | Type / values                                             | Default                                  | Description                                                         |
| --------------------------- | --------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| FormInput                   | Input props                                               | Native defaults                          | Shared 36px minimum-height field; at least 44px on coarse pointers. |
| FormSelectTrigger           | SelectTrigger props except `size`                         | Native defaults                          | Full-width shared form select trigger.                              |
| LockedInput                 | FormInput props except `readOnly`                         | —                                        | Always read-only; remains focusable and copyable.                   |
| SearchInput                 | FormInput props except `type`                             | —                                        | Always `type=search`; decorative search icon.                       |
| CredentialFields `disabled` | boolean                                                   | `false`                                  | Disables username, password and submit controls together.           |
| CredentialError             | none                                                      | —                                        | Generic non-enumerating authentication failure message.             |
| `formLinkVariants`          | `(variant?: ButtonVariant, className?: string) => string` | `variant=default`, `className=undefined` | Returns Button styling for a real navigation link.                  |

## Architecture and state ownership

![Hosting form owns values + auth submit. Form / Credentials owns native form fields. Input / Button owns focus and native validity.](assets/architecture.svg)

FormInput and FormSelectTrigger own only their shared visual field treatment. The parent form owns values, validation and submission. LockedInput forces read-only semantics; SearchInput forces search type. CredentialFields emits native form fields but the hosting form/security system owns authentication and response handling.

## Acceptance criteria

- FormInput and FormSelectTrigger meet the shared 36px field height and 44px coarse-pointer minimum.
- LockedInput cannot be edited but its value can be focused and copied.
- Credential fields expose associated username and password labels and preserve native required/autocomplete semantics.
- CredentialError gives a generic failure without revealing account existence.
