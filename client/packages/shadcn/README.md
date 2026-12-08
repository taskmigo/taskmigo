# @taskmigo/shadcn

This private workspace owns the unmodified upstream React primitives. Applications must use `@taskmigo/ui`, not import this package directly. The pinned [upstream source](https://github.com/shadcn-ui/ui/tree/e4734c7c1a09272e5fad0713cee2b35979eedad4/apps/v4/registry/new-york-v4/ui) and MIT license are recorded with exact Git blob hashes in `upstream.json`.

Do not edit the vendored components or run a formatter over them. Keep TypeScript checks enabled. Upgrade by reviewing the upstream registry source at a new pinned revision, updating the four source files and provenance together, then running the shared component contracts and visual tests. The CLI configuration records the chosen style; do not run an unreviewed registry overwrite. Any necessary Taskmigo customization belongs in `@taskmigo/ui`.
