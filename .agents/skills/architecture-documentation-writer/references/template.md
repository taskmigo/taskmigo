# Architecture article template

Use only applicable sections. Replace placeholders and remove empty sections. Update the existing knowledge index when adding an article. This is a writing template, not an approval artifact.

```markdown
---
type: Architecture
title: "<Architecture topic>"
description: "<One sentence describing scope and purpose.>"
tags:
  - <meaningful-kebab-case-tag>
---

# <Architecture topic>

<What exists, why it exists, and where its responsibility ends.>

## Architecture

<One Mermaid flowchart with named boundaries when useful.>

| Owner | Responsibility | Boundary or lifetime |
| --- | --- | --- |
| <Logical component> | <Distinct responsibility> | <Relevant constraint> |

## Boundaries

<Dependency directions, public contracts, state and authority.
Link the owning source.>

## Runtime behavior

<Representative flows, lifecycle and consequential failure semantics.
Use a Mermaid sequence or state diagram when it clarifies the behavior.>

## Design decisions

<Choice, rationale, trade-off and limitation.
Link approved records when available.>

## Source references

<Links to owning implementation, contracts, verification and guides.
Explain what each establishes.>
```

Use more specific section titles such as Connection lifecycle or Authorization boundary when they improve retrieval. Keep exact signatures, configuration defaults and detailed procedures with their authoritative owners.
