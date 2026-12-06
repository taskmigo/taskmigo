# Client instructions

- Read [DESIGN.md](../DESIGN.md) before designing or changing user-facing UI. Use its semantic tokens, component guidance and responsive/accessibility requirements; do not invent conflicting conventions.
- Preserve product behavior, authorization and authentication boundaries. The design reference does not override the Taskmigo specification.
- When changing the design reference, validate it from the repository root with `npx @google/design.md lint DESIGN.md` and inspect the findings. Use the pinned CLI version in the Markdown workflow for reproducible CI.
