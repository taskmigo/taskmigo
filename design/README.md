# Design library

`taskmigo.fig` is the editable visual representation of approved components and screens, opened with
[OpenPencil](https://openpencil.dev). [DESIGN.md](../DESIGN.md) owns tokens and standards, the
[Product Specification](../docs/index.md#product-specification) owns behavior, and `@taskmigo/ui` owns the
implementation contract. The document never changes any of them.

The [Designer](../.claude/agents/designer.md) authors and reviews it. The maintainer approves designs. Its renders are
review evidence, not [visual baselines](../docs/design/README.md).

## Commands

Install once with `pnpm install --frozen-lockfile` in this folder, then run `pnpm run <command>`.

| Command      | Result                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------- |
| `sync`       | Brings variables and text styles in line with DESIGN.md. It never changes a layer            |
| `check`      | Stale tokens, CSS differences, the project rules and OpenPencil's strict lint                |
| `list`       | The components and screens by owning package, with their export or source                    |
| `render`     | Every component and screen as PNG into `results/`                                            |
| `diff`       | Changed tokens and designs since a revision, the designs they reach, before and after images |
| `openpencil` | The pinned OpenPencil CLI: `info`, `tree`, `query`, `node`, `lint`, `analyze`, `eval`        |
| `test`       | The tests of this tooling and of the committed document                                      |

`sync --check` only reports. `diff` takes a revision or a `.fig` file and defaults to `origin/next`.

`sync`, `check`, `list`, `render` and `diff` run OpenPencil without network access. Japanese text needs an installed
Noto Sans CJK, for example `fonts-noto-cjk` on Linux. Set `OPENPENCIL_FONT_DIRS` to its folder to draw with that font
only. `render` fails when a font is missing.

## Structure

The document has exactly three pages. A page uses its own components and those of the pages before it.

| Page            | Holds                                        | Metadata of each top-level item             |
| --------------- | -------------------------------------------- | ------------------------------------------- |
| Shared UI       | `@taskmigo/ui` primitives and compositions   | id, package, export, source, classification |
| Feature UI      | Business components, by their owning package | id, package, source, classification         |
| Screens & Flows | Route layouts that compose instances         | id, package, source, route                  |

The metadata is plugin data named `taskmigo`, a JSON object. `variants` lists the values that a component set must
have, `derived` says why colors are computed at runtime instead of bound to a token, and `spec`, `story` and `test`
name files that must exist. Variables and text styles are not a fourth group.

Foundations come from DESIGN.md: a design rule or token changes there first, with the maintainer's approval, then
`sync` carries it into the document. A token that layers still use cannot be removed.

## CSS

`tokens/css-mapping.json` names the CSS declarations of the colors and radii. `check` compares these two groups and
generates no CSS. Typography, spacing and motion are not compared, and neither are the entries that map to `null`:
`info`, `info-surface` and `radius/full`.
`pending` records the differences that wait for a maintainer's decision; a new or changed difference fails. The
document follows DESIGN.md, so where an entry is pending it differs from the running application.

The primary hover color keeps the runtime formula of `theme.css`; DESIGN.md holds its reference swatch. Appearance
colors are computed at runtime from OKLCH values, so their layers hold sample results and name that in `derived`.

## Exceptions

The screens are drawn from the approved desktop light references in [docs/design](../docs/design/README.md), one for
each. Narrower widths are not drawn, and dark appearance is the dark mode of the variables. The document has no
monospace font or backdrop blur, and code coloring and theme swatches are samples.

The Ticket list screens are built from the parts of `DataTable` (toolbar, header and footer) around Feature UI rows,
not from the `DataTable` set itself: the pinned release cannot add rows to an instance. Change the gap or the frame of
the set and of the screens together.

## Continuous integration

The Design check runs `test` and `check`, and on a pull request `diff` against the target branch. The report and the
images are the artifact `design-changes`. Lint errors, stale tokens, CSS differences and rule findings fail; lint
warnings are advice.

## Merge conflicts

Git treats the document as binary and does not merge it. Take the version of the target branch, apply your change
again on it, then run `sync` and `check`. A scripted edit can be run again; an edit made by hand is made again.

## Limits of the pinned release, `@open-pencil/cli` 0.19.0

- A property that is bound to a variable follows it: unbind before you give it another value.
- A paint keeps an opacity only when it is set after its variable is bound.
- A new variable value resets the opacity of the paints bound to it. `sync` gives the opacity back.
- A swapped nested instance keeps the text and color overrides of the one it replaces. Set them again.
- HTML import gives layers with literal values. Bind them to variables and replace them with instances before they
  enter the library.
- JSX and Tailwind export is a starting point for reading a design. It does not use `@taskmigo/ui` and is not
  production code.
- The desktop application and its MCP and ACP server are not verified here, so the repository configures neither.
  Only Linux is verified.
