---
name: architecture-documentation-writer
description: Use when writing, revising or reviewing architecture documentation, subsystem overviews, module boundaries, dependency diagrams, runtime lifecycles, integration contracts or architectural decisions, especially when documentation is bloated, stale or hard to navigate.
---

# Architecture documentation writer

Explain the architecture a developer needs to understand, change and operate safely. Source owns implemented facts; documentation retains context, boundaries, non-obvious invariants and rationale that source alone does not communicate efficiently.

Apply the [delivery policy](../taskmigo-delivery/SKILL.md), [knowledge maintenance](../../../docs/engineering/standards/knowledge-maintenance.md) and [review standards](../../../docs/engineering/standards/review.md). Start from the [knowledge index](../../../docs/index.md). This is an authoring technique, not a lifecycle, policy authority or approval gate.

## 1. Establish architectural scope

Find the existing owner before creating another. Architecture documents explain the durable technical structure and constraints of a system or subsystem, not a feature's business behavior or its implementation walkthrough. Name the subject, its abstraction level, what it owns, and what it explicitly does not own. A feature may be a consumer or evidence example. Describe cross-cutting constraints at their actual technical boundary.

| Reader's question                                            | Owner or view                                                                                            |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Where does this subsystem fit?                               | Architecture overview and boundary diagram                                                               |
| Who owns state, execution, dependencies or authority?        | Subsystem architecture                                                                                   |
| What happens on a request, reconnect or failure?             | Runtime flow in the owning architecture                                                                  |
| Why was this design chosen?                                  | Rationale in the owning architecture; separate decision record for an independently significant decision |
| How is a particular feature implemented or used?             | Feature implementation guide or product documentation, as appropriate                                    |
| How do I extend or operate it?                               | Developer guide or runbook, linked from architecture                                                     |
| What are exact signatures, defaults, inventories or schemas? | Source, code documentation, configuration or generated contracts                                         |
| What should the product do?                                  | [Product Specification writer](../product-specification-writer/SKILL.md)                                 |
| How is a reusable UI component designed?                     | [Component Specification writer](../component-specification-writer/SKILL.md)                             |

Feature documentation may explain a capability's workflow, implementation, or usage. Product Specification owns approved business intent and acceptance criteria; feature implementation facts remain source-owned. Do not turn architecture documents into screen inventories, implementation tutorials or feature status reports.

Keep one authoritative explanation per concept. Split by ownership, audience or retrieval need, not arbitrary length.

## 2. Trace source before drafting

- Identify the target revision, scope, entry points, public exports, dependency edges, composition roots, direct consumers, state owners, configuration and relevant tests. Trace both sides of important boundaries.
- Use approved designs to establish intent, not prove implementation. Distinguish current implementation, approved but unimplemented intent and proposals. Report discrepancies in the owning issue or PR rather than treating defects as architectural rules.
- Gather evidence for relevant lifetimes, failure handling, cancellation, authorization and data ownership. Test source establishes intended coverage; only real revision-matched execution establishes a passing result. Architectural patterns alone do not prove performance, security or reliability.
- Map material claims to owning files or contracts. Use stable relative links for navigation and immutable revisions in review evidence where required. If evidence is unavailable, narrow the claim or explicitly identify the uncertainty. Never invent components, edges, rationale or test results.

## 3. Write the smallest sufficient article

Use the [canonical template](references/template.md) for consistent structure. Its required core explains scope, architecture, boundaries and source ownership; include optional views only when they answer a material question. The template adapts arc42 and C4 concepts without requiring their complete document or diagram sets. Write in English. Lead with purpose, context and architectural guarantees. Put the primary diagram near the top when relationships are better conveyed visually. Keep each section focused on one question.

- **Overview:** purpose, scope, architectural intent and important non-goals.
- **Architecture:** topology and ownership. Add a responsibility table when it contributes distinct information such as lifetime, authority or dependency constraints.
- **Boundaries:** dependency direction, contracts, ownership, trust and non-negotiable invariants. This is core architecture. Link exact APIs.
- **Runtime behavior:** representative flows, transitions and consequential failures. Distinguish resource lifetimes. Explain cancellation, timeout, retry and shutdown guarantees, including unknown outcomes.
- **Design decisions:** non-obvious rationale, credible alternatives, trade-offs and enduring limitations. Cite decision records for historical intent; label an inference from code as a design consequence, not an approved historical reason.
- **Source references:** a short path to implementation, contracts, tests and related guides. Link near claims when more useful.

Use short paragraphs, meaningful headings, explicit actors and verbs, tables for comparisons and numbered steps for ordered flows. Define terms at first use. Remove generic benefits, repeated summaries, empty sections, change histories and details readily retrievable from source. Keep existing OKF metadata and knowledge navigation; Git owns history.

## 4. Draw useful diagrams

| Need                                    | Suitable view                                  |
| --------------------------------------- | ---------------------------------------------- |
| Responsibilities and dependencies       | Mermaid `flowchart`                            |
| Communication across runtime boundaries | Mermaid `sequenceDiagram`                      |
| Resource lifetimes and transitions      | Mermaid `stateDiagram-v2` or `sequenceDiagram` |
| Deployment or trust boundaries          | Mermaid `flowchart` with named subgraphs       |

Use fenced `mermaid` blocks as the default for architecture diagrams in GitHub Markdown. Prefer stable Mermaid syntax supported by the target renderer. ASCII diagrams are a fallback only when Mermaid and other suitable rendered formats are unavailable; use SVG for precision or visual requirements Mermaid cannot express. Keep the Mermaid source editable in the owning document rather than duplicating it as an image.

Each diagram answers one question with responsibility-based labels, meaningful directed edges and explicit runtime or trust boundaries. State whether edges mean dependencies, ownership or communication. Do not mix those meanings without explicit labels or a legend. Group execution realms with named subgraphs, use sequence diagrams for interactions in time, and show significant alternatives only when they clarify the flow. Prefer compact diagrams, default theme colors and legible labels; avoid decorative graphics, unnecessary crossings and color-only distinctions. Verify Mermaid syntax and inspect rendered output in GitHub, including light/dark and narrow layouts where possible. Report unverified syntax or rendering explicitly.

### Mermaid compatibility and verification

- Follow [GitHub diagram documentation](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams) and the Mermaid version supported by GitHub. Use conservative syntax and explicit, non-reserved identifiers. Quote flowchart labels; avoid experimental diagram types and custom theme directives.
- In sequence diagrams, do not use raw semicolons in message or note text. They are statement separators; rephrase the text or encode the punctuation as `#59;` as described in the [Mermaid sequence syntax](https://mermaid.js.org/syntax/sequenceDiagram.html).
- Extract and parse each exact Mermaid block with a compatible Mermaid parser or CLI, then inspect rendering on GitHub. Check semantic correctness separately. Fence balance, static lint, and a visually plausible source are not parser evidence. If a parser or renderer is unavailable, record the missing evidence in the PR and do not mark the diagram verified.

## 5. Review and minimize

| Check        | Passing condition                                                                           |
| ------------ | ------------------------------------------------------------------------------------------- |
| Accuracy     | Material claims and diagram edges have evidence; proposals are distinct from implementation |
| Boundaries   | Relevant owners, dependencies, authority and lifetimes are clear                            |
| Runtime      | Normal and important failure semantics are understandable                                   |
| Rationale    | Non-obvious decisions explain why and their limits                                          |
| Navigation   | Links resolve to authoritative artifacts                                                    |
| Economy      | No duplicated contracts, unnecessary sections, inventories or generic filler                |
| Presentation | Useful diagrams, readable tables, consistent terms and valid metadata                       |

Before scoring, ask whether the article remains useful when a consumer feature changes or another adopts the same boundary. Remove feature-specific business rules, UI flows, inventories and extension recipes; retain shared technical invariants and representative consumer links. For a feature-specific subsystem, retain structural facts, not its product requirements. Missing material architectural invariants or feature behavior presented as system architecture require rework.

Delete sentences that do not help readers understand a boundary, make a decision, avoid a failure or find an authoritative source. Preserve safety invariants and limitations even when they take more space. Fewer words are not inherently better.

Report changed owners, evidence checked, discrepancies and unverified claims or rendering in the existing issue or PR. Follow repository verification and approval rules. A self-review is not independent evidence.

See the [illustrative example](references/example.md) and [evaluation scenarios](references/evaluation.md).
