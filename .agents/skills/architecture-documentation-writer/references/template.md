# Canonical architecture article template

This repository template is a lightweight adaptation of [arc42](https://arc42.org/overview/) for document structure and the [C4 model](https://c4model.com/) for choosing the level of a diagram. It is not a claim of full arc42 or C4 compliance.

## Section contract

| Section | Applicability | Reader outcome |
| --- | --- | --- |
| Overview | Core | Understand purpose, scope, key constraints and non-goals. |
| Architecture | Core | See the system or subsystem in context and identify its principal building blocks. |
| Boundaries | When ownership, dependency or trust rules need explanation | Know who owns state, contracts and authority. |
| Runtime behavior | When meaningful interactions or lifetimes exist | Understand normal flow and consequential failure behavior. |
| Deployment | When topology or environment changes behavior | Locate relevant execution and infrastructure boundaries. |
| Design decisions | When non-obvious trade-offs or constraints exist | Understand why a design exists and its known limitations. |
| Verification and source references | Core | Locate authoritative implementation, contracts, tests and evidence. |

Keep a short article in one file. Link existing owners instead of copying their content. Use one diagram per distinct question and select the appropriate C4 abstraction level; do not force all four levels. Required quality goals, security constraints, failure semantics and risks belong in the relevant section, not duplicated in standalone reports. Keep OKF metadata and update the knowledge index when adding an article.

## Copyable Markdown skeleton

Replace placeholders and delete inapplicable sections. The example diagrams use generic labels; replace their nodes and edges with evidence-backed facts. Follow the skill's Mermaid verification instructions.

````markdown
---
type: Architecture
title: "<Architecture topic>"
description: "<One sentence describing scope and purpose.>"
tags:
  - <meaningful-kebab-case-tag>
---

# <Architecture topic>

<What exists, why it exists, key constraints and where its responsibility ends.>

## Architecture

<Choose context or subsystem detail. Explain only important relationships.>

```mermaid
flowchart TB
    caller["Caller"]
    subgraph scope["Subsystem"]
        entry["Public entry point"] --> owner["Owning component"]
    end
    caller -->|Contract| entry
```

| Owner | Responsibility | Boundary or lifetime |
| --- | --- | --- |
| <Logical component> | <Distinct responsibility> | <Relevant constraint> |

## Boundaries

<Dependency direction, public contracts, state ownership and trust boundaries.
Link the owning source.>

## Runtime behavior

<Representative interactions, lifecycle, failure and recovery guarantees.>

```mermaid
sequenceDiagram
    participant Caller
    participant Owner
    Caller->>Owner: Request
    Owner-->>Caller: Result
```

## Deployment

<Include only when execution environments or topology affect the design.>

## Design decisions

| Decision | Rationale | Trade-off or limitation |
| --- | --- | --- |
| <Choice> | <Evidence-backed reason> | <Consequence> |

## Verification and source references

| Source owner | What it establishes |
| --- | --- |
| <Implementation or contract link> | <Relevant architectural claim> |
| <Test owner link> | <Invariant exercised by the test> |
````

Use more specific section titles such as Connection lifecycle or Authorization boundary when they improve retrieval. Inline source links may satisfy the source-reference requirement; do not repeat the same links in a final table. Exact signatures, defaults and detailed procedures remain with their authoritative owners. A source test is not proof of a passing execution.
