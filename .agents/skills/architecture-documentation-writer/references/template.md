# Canonical architecture article template

This template is for system or subsystem architecture, not feature documentation, Product Specification, developer tutorials or release reports. A feature may provide an example of an architectural boundary; it must not dictate the article's structure.

This repository template is a lightweight adaptation of [arc42](https://arc42.org/overview/) for document structure and the [C4 model](https://c4model.com/) for choosing the level of a diagram. It is not a claim of full arc42 or C4 compliance.

## Section contract

| Section                            | Applicability                                    | Reader outcome                                                                       |
| ---------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Overview                           | Core                                             | Understand purpose, scope, key constraints and non-goals.                            |
| Architecture                       | Core                                             | See the system or subsystem in context and identify its principal building blocks.   |
| Boundaries                         | Core                                             | Know dependency direction, ownership, contracts, authority and mandatory invariants. |
| Runtime behavior                   | When meaningful interactions or lifetimes exist  | Understand normal flow and consequential failure behavior.                           |
| Deployment                         | When topology or environment changes behavior    | Locate relevant execution and infrastructure boundaries.                             |
| Design decisions                   | When non-obvious trade-offs or constraints exist | Understand why a design exists and its known limitations.                            |
| Verification and source references | Core                                             | Locate authoritative implementation, contracts, tests and evidence.                  |

For a system overview, describe external actors and major execution or deployment units. For a subsystem, describe its interfaces, dependencies and internal ownership. A static policy or contract does not necessarily need a sequence diagram. Use a diagram when it explains a relationship better than prose.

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

<Purpose, architectural scope, abstraction level, key invariants and non-goals.>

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

| Owner               | Responsibility            | Boundary or lifetime  |
| ------------------- | ------------------------- | --------------------- |
| <Logical component> | <Distinct responsibility> | <Relevant constraint> |

## Boundaries

<Dependency direction, public contracts, state ownership, trust and architectural invariants.
Link the owning source. Exclude feature-specific business rules and API field inventories.>

## Runtime behavior

<Cross-boundary interactions, resource lifetimes, failure and recovery guarantees.
Describe shared architectural behavior, not a business workflow.>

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

| Decision | Rationale                                                        | Trade-off or limitation |
| -------- | ---------------------------------------------------------------- | ----------------------- |
| <Choice> | <Recorded rationale or explicitly identified design consequence> | <Consequence>           |

## Verification and source references

| Source owner                      | What it establishes               |
| --------------------------------- | --------------------------------- |
| <Implementation or contract link> | <Relevant architectural claim>    |
| <Test owner link>                 | <Invariant exercised by the test> |
````

Use more specific section titles such as Connection lifecycle or Authorization boundary when they improve retrieval. Inline source links may satisfy the source-reference requirement; do not repeat the same links in a final table. Exact signatures, defaults and detailed procedures remain with their authoritative owners. A source test is not proof of a passing execution.
