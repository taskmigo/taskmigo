# Component Specification template

Write for a developer who wants to understand the component quickly. Use plain English and lead with visuals. Omit irrelevant sections; do not turn the template into a mandatory checklist. Use the existing Architecture OKF metadata for durable documentation. Place the specification in `docs/architecture/components/<component>/README.md` with its figures in the adjacent `assets/` folder.

## Overview

One or two sentences: what the component does and when to use it.

Shadcn Component: XXX, YYY (include once when applicable; replace with verified component names).

Describe the reusable intended contract only. Exclude screen-specific layout, dimensions, overrides and workflows; those belong to UI integration. Keep implementation status and historical comparisons in the delivery record.

## Visual Anatomy

Embed one self-contained SVG with numbered callouts, region responsibilities and integrated legend. Provide meaningful alt text and SVG title/description.

## Dimensions and Layout

Embed a self-contained SVG in the same style. Include dashed extension lines, arrows, dimensions, typography, spacing, responsive constraints, token values and evidence status. For standard-based constraints, use a single short reference to the applicable standard and criterion. Explain only meaningful product-specific rationale or exceptions outside the figure. Show the specified layout and interaction conditions only, never a current-versus-target comparison. Do not imply invisible hit areas or invented measurements.

### Sizes

If the component offers explicit sizes, show the available options and their dimensions in a gallery under Dimensions and Layout. Keep input-dependent sizing rules in the blueprint; do not repeat them in a separate Sizing section or figure.

## Color specification

Embed `assets/colors.svg` on the canonical dark canvas. Draw the component and applicable states with arrows directly to color-bearing regions, labeled with CSS variable names and conditional opacity. Link the [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for Light/Dark values and shared formulas; do not repeat HEX labels, token tables, palette swatches or two-theme grids. Use neutral callouts for inherited mappings and amber for Taskmigo-specific overrides, with a compact legend. Identify runtime and external colors without inventing CSS variables. Link inherited component contracts where applicable; show only component-specific rules and omit a customization-rationale block. Preserve meaningful accessible descriptions.

## Variants

Use a visual gallery with example actions and usage labels. Avoid duplicating gallery content in Markdown tables.

## Interaction

Show meaningful visual states and reusable user flows, including async success and failure where relevant. Use generic examples rather than screen-specific workflows.

## Accessibility

State whether keyboard navigation is supported or not applicable. Show relevant keys, focus movement, activation and disabled behavior visually when useful. Cover accessible name, role, state, screen reader feedback, contrast and touch sizing as applicable. Distinguish standalone controls from composite behavior. Reference applicable standards concisely; use observable acceptance criteria, not conformance claims.

## Props

| Prop | Type / values | Default | Description |
| --- | --- | --- | --- |

Document public props and relevant events, permitted values, required props, verified defaults and concise behavior. Use — for no default. Include material inherited props explicitly. If native HTML attributes and events are supported, include a dedicated inherited-props row with the native element type, representative props, and any exclusions or constraints. Do not list every generic HTML attribute. Do not include coding examples or import snippets.

## Architecture

Use a single focused diagram for conceptual component hierarchy, responsibility and state ownership where practical. Show distinct flows separately if one diagram would become crowded. Do not include source paths, file or folder trees, or implementation notes. Keep technical evidence in the delivery record.

## Acceptance criteria

List concise, observable required outcomes. Do not include previous behavior, migration details, implementation status or test execution evidence. Record those in delivery review.
