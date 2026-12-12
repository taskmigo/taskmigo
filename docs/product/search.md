---
type: Product Specification
title: "Finding resources"
description: "Authorized filtering, ordering and pagination."
tags:
  - search
  - query
---

# Finding resources

## Overview

Users narrow supported collections, order results and browse pages according to authorized visibility. A displayed attribute is not automatically searchable.

## Actors and Permissions

Users may find only resources visible under their effective [access rules](access.md). Each resource defines the supported search attributes and ordering.

## Functional Requirements

### QRY-FR-001 — Filter resources

- **SCHEMA-003, FILTER-001–003, QRY-001–004:** Filters are Boolean combinations of supported field-to-value comparisons. Allow equality, inequality, ordering and text containment only where supported. Explicit match-all and match-none filters are valid; AND/OR combinations preserve their ordinary Boolean meanings. Omitted filter leaves the permitted collection unchanged. Invalid syntax, unknown fields, unsupported operators and incompatible types are errors, not unrestricted or falsely empty results. Explicit absent-value equality/inequality is permitted only for nullable attributes. Empty text is not the same as an absent value. Arbitrary expressions, field-to-field comparisons and general membership are not promised.

### SORT-FR-001 — Order results

- **SORT-FR-001–003, SORT-001–002:** Apply sorts in selected priority and direction; reject duplicates and unsupported fields. Missing values appear last in either direction. Without explicit sorting, each resource uses its defined stable default (User and Ticket collections use identity order); explicit sorting does not imply a universal additional tie-breaker.

### QRY-FR-002 — Browse authorized pages

- **PAGE-001, PERSIST-002, PERF-002:** Permissions, scope and filters determine the matching collection before sorting and paging. Page numbering starts at 1; default page size 20, allowed sizes 1–100. Return the requested page, page size, total authorized matching items and total pages. Totals describe authorized matching items, not the whole unfiltered collection. Invalid options never disclose unrestricted data.
- **CONTEXT-001, DATA-004:** The [approved Ticket registry](tickets.md#finding-tickets) supersedes the old compatible-template-history restriction. Global and Type-scoped queries use the stable registered namespace; Type scope restricts matching Tickets, not available Fields.

## User Experience

Present supported filter/sort options, visible active selections and consistent pagination. Loading, no results and failure are distinct. Invalid input must not silently broaden results. See the [Ticket list](ticket-screens.md#tkt-ui-001--ticket-list) for the concrete design. The current Ticket workspace offers only the single-sort and title/Type/Status filters described in that screen; other current paginated resource lists expose count and Previous/Next at 20 entries per page, without filter or sort controls. Type, Field and Template history lists are not paginated. Audit has fixed newest-first ordering and no user-selectable filter/sort. The broader query capability does not imply a general query-builder UI; [#452](https://github.com/taskmigo/taskmigo/issues/452) tracks proposed advanced Ticket search. When a later page becomes empty, users must be able to recover without silently broadening filters; the current recovery gap is tracked in [#456](https://github.com/taskmigo/taskmigo/issues/456).

## Acceptance Criteria

QRY-VER-001–006 and SORT-VER-001–002: Verify valid/invalid typed comparisons, empty-value rules, priority, nulls-last, unsupported options, consistent authorized totals and page membership. No cursor pagination or universal searchable/sortable attribute is implied.

### QRY-AC-001 — Paginate permitted matches

**Given** a collection containing both permitted and denied resources,

**When** a user applies a valid filter, sort and page,

**Then** the returned items and totals describe only permitted matches, ordered before page selection.

### QRY-AC-002 — Reject unsupported filters

**Given** a caller supplies an unknown field, unsupported operator or incompatible comparison value,

**When** the collection is requested,

**Then** the invalid request fails rather than returning an unfiltered or falsely successful empty collection.

### QRY-AC-003 — Keep missing values last

**Given** a sortable nullable Field has both present and missing values in permitted results,

**When** the user chooses ascending or descending order,

**Then** missing values appear after present values in both directions before pagination.
