# Product Specification template

Use English and a capability-first structure. Omit sections that do not apply; a UI companion does not repeat business requirements owned by its capability. The [OKF metadata policy](../../../../docs/engineering/standards/knowledge-maintenance.md#okf-knowledge-metadata) governs frontmatter. Use compact paragraphs and tables when they carry the same information.

```markdown
---
type: Product Specification
title: Capability name
description: One-sentence business scope.
tags:
  - capability
---

# Capability name

## Overview

Business purpose and scope.

## Actors and Permissions

Actors, permitted actions and restrictions.

## Business Model

Business entities, attributes, relationships and invariants.

## Lifecycle

States and permitted transitions.

## Business Rules

Shared rules with stable identifiers where useful.

## Functional Requirements

### TICKET-FR-0001 — Action

**Actor:** Authorized actor.

**Preconditions:** Required business conditions.

**Business rules:** Observable validation, restrictions and exceptional behavior.

**Expected outcome:** Observable result.

## User Experience

### TICKET-UI-0001 — Screen

**Purpose:** User objective.

**Navigation:** Entry and exit points.

**Layout and content:** Regions, hierarchy and displayed information.

**Actions:** Controls, enabled conditions and outcomes.

**Appearance:** Semantic colors, icons and visual emphasis.

**Responsive behavior:** Desktop, tablet and mobile.

**States:** Loading, empty, error, disabled and success as applicable.

**Visual references:** Approved real screen references, if available.

## Acceptance Criteria

### TICKET-AC-0001 — Important scenario

**Given** initial business conditions,

**When** an actor performs an action,

**Then** the observable outcome occurs.

## Open Decisions

Unresolved business questions, if any.
```

Use FULL-CAPABILITY-TYPE-NNNN for every active requirement ID: full English business capability in upper kebab case, BR (business rule), FR (functional requirement), UI (user interface requirement), or AC (acceptance criterion), followed by a nonzero four-digit sequence starting at 0001. Allocate independently by capability and type, above the greatest active or retired sequence; never reset, fill gaps or renumber. Obtain maintainer approval for a new capability name and update the shared identity validator. Declare each new ID exactly once in an ID heading or a leading bold ID label. Existing grouped labels list explicit IDs, never ranges; a heading ID may also appear in its own grouped label. Inline references do not declare IDs. Existing IDs are immutable even when their wording or document location changes. Retire an ID only with explicit maintainer approval: remove its active declaration and references and append its ID, reason, tracking issue and replacement IDs (empty when none) to [retired-requirements.json](../../../../docs/product/retired-requirements.json). Never reuse a retired ID or edit existing registry records. Git history retains old requirement content. Shared rules live with their capability; cross-reference rather than repeat. Simple requirements and screen descriptions may use compact paragraphs or tables instead of repeating every field above. Give important concurrency, authorization, historical data and lifecycle cases Given/When/Then acceptance; do not repeat every rule as a scenario. UI requirements describe user-visible navigation, layout, colors, controls, actions and feedback, not component imports, CSS, API payloads or implementation. Use DESIGN.md for shared visual values and actual approved baselines for appearance evidence.

Apply Atomic Specification: the merged branch describes integrated business intent; an issue carries approved future work until its implementation, requirements and verification land together in one PR. Keep approved target designs in their issues, not in an active screen contract on next; an approved but unmerged PR can contain its own target specification. Record genuine unresolved business decisions, and surface observed defects rather than redefining them as acceptable. Do not maintain per-requirement implementation-status flags. Preserve existing business rules and acceptance obligations during restructuring.
