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

### QUERY-FR-0001 — Filter resources

- **QUERY-BR-0010, QUERY-BR-0003, QUERY-BR-0004, QUERY-BR-0005, QUERY-BR-0006, QUERY-BR-0007, QUERY-BR-0008, QUERY-BR-0009:** Filters are Boolean combinations of supported field-to-value comparisons. Allow equality, inequality, ordering and text containment only where supported. Explicit match-all and match-none filters are valid; AND/OR combinations preserve their ordinary Boolean meanings. Omitted filter leaves the permitted collection unchanged. Invalid syntax, unknown fields, unsupported operators and incompatible types are errors, not unrestricted or falsely empty results. Explicit absent-value equality/inequality is permitted only for nullable attributes. Empty text is not the same as an absent value. For a field that holds several choices, containment tests one exact choice; see [Finding Tickets](tickets.md#finding-tickets). Arbitrary expressions, field-to-field comparisons and general membership are not promised.

### QUERY-SORT-FR-0001 — Order results

- **QUERY-SORT-FR-0001, QUERY-SORT-FR-0002, QUERY-SORT-FR-0003, QUERY-SORT-BR-0001, QUERY-SORT-BR-0002:** Apply sorts in selected priority and direction; reject duplicates and unsupported fields. Missing values appear last in either direction. Without explicit sorting, each resource uses its defined stable default (User and Ticket collections use identity order); explicit sorting does not imply a universal additional tie-breaker.

### QUERY-PAGINATION-FR-0001 — Browse authorized pages

- **QUERY-PAGINATION-BR-0001, QUERY-PAGINATION-BR-0003, QUERY-PAGINATION-BR-0002:** Permissions, scope and filters determine the matching collection before sorting and paging. Page numbering starts at 1; default page size 20, allowed sizes 1–100. The highest allowed page number is 21474837 at every page size; a larger page number is an invalid option, rejected as a validation error and never answered as a server error. Return the requested page, page size, total authorized matching items and total pages. Totals describe authorized matching items, not the whole unfiltered collection. Invalid options never disclose unrestricted data.
- **QUERY-BR-0001, QUERY-BR-0002:** The [approved Ticket registry](tickets.md#finding-tickets) supersedes the old compatible-template-history restriction. Global and Type-scoped queries use the stable registered namespace; Type scope restricts matching Tickets, not available Fields.

## User Experience

The [People list](people.md#user-ui-0001--people) offers the same Basic or Expression filter, multi-field sort and column choice as Tickets. Present supported filter/sort options, visible active selections and consistent pagination. An applied filter and sorting last while the list stays open; opening the list again or reloading the page starts from its defaults. Loading, no results and failure are distinct. Invalid input must not silently broaden results. See the [Ticket list](ticket-screens.md#ticket-ui-0001--ticket-list) for the concrete design. The Ticket workspace offers quick title/Type/Status filters and sorting together with the advanced field comparisons and ordered multi-sort described in that screen; other current paginated resource lists expose count and Previous/Next at 20 entries per page, without filter or sort controls. Type, Field and Template history lists are not paginated. Audit has fixed newest-first ordering and no user-selectable filter/sort. The advanced Ticket search UI offers mutually exclusive Basic and Expression filter modes. Only the applied mode determines filtering. Expression mode accepts the supported filter expression and displays a read-only logical tree when representable. As users edit the expression, the editor offers field and operator suggestions for the permitted list and marks syntax issues. Suggestions respond to cursor movement without waiting for server validation. The server confirms the expression and supplies the logical tree and semantic diagnostics. Pending or unavailable validation is distinct from an invalid expression. Applying a search requires current successful validation, followed by normal server execution. Preview availability does not determine query validity. When a later Ticket page becomes empty, users can return to the previous or first page without silently broadening filters. The shared-list recovery gap is tracked in [#456](https://github.com/taskmigo/taskmigo/issues/456).

A dialog that picks Groups, Roles, Statements, people or a Ticket, and the list of [the people of an Organization](people.md#user-ui-0008--people-of-an-organization), search while the User types. The search starts after a short pause in typing, and clearing it shows everything at once. Only the answer to the latest text and page is shown; until it arrives, the earlier results are marked as outdated, and those of another text cannot be used. Such a dialog keeps its size and place while it searches, finds nothing or fails. Only its results scroll, except in a very low window, where the whole dialog does. It offers pages only when there are several. A failed search keeps the text and the choices, and the User can try again.

## Acceptance Criteria

QUERY-AC-0003, QUERY-AC-0004, QUERY-AC-0005, QUERY-AC-0006, QUERY-AC-0007, QUERY-AC-0008 and QUERY-SORT-AC-0001, QUERY-SORT-AC-0002: Verify valid/invalid typed comparisons, empty-value rules, priority, nulls-last, unsupported options, consistent authorized totals and page membership. No cursor pagination or universal searchable/sortable attribute is implied.

### QUERY-PAGINATION-AC-0001 — Paginate permitted matches

**Given** a collection containing both permitted and denied resources,

**When** a user applies a valid filter, sort and page,

**Then** the returned items and totals describe only permitted matches, ordered before page selection.

### QUERY-AC-0001 — Reject unsupported filters

**Given** a caller supplies an unknown field, unsupported operator or incompatible comparison value,

**When** the collection is requested,

**Then** the invalid request fails rather than returning an unfiltered or falsely successful empty collection.

### QUERY-AC-0002 — Keep missing values last

**Given** a sortable nullable Field has both present and missing values in permitted results,

**When** the user chooses ascending or descending order,

**Then** missing values appear after present values in both directions before pagination.
