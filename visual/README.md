# Visual tests

This package takes the screenshots of the Web application and compares them with the approved images in `docs/design/`. It runs the production build against a mock backend, so it needs no server and no Kubernetes. [Visual baseline approval](../docs/design/README.md) owns the rules for baselines, review and approval.

| Folder     | Content                                                                           |
| ---------- | --------------------------------------------------------------------------------- |
| `screens/` | The specs that open the screens and take the screenshots                          |
| `capture/` | What the specs share, and the run of a capture in CI: build, shards, resource use |
| `backend/` | The mock API and the sign-in provider. See the [backend guide](backend/README.md) |
| `review/`  | Comparison with the approved images, the review report and its publication        |
| `colors/`  | A check of the contrast of every appearance color in Chromium, Firefox and WebKit |

`results/` and `generated/` are local output that Git ignores.

## Commands

Run them in this folder. Capturing needs the build of the client and a Redis; [Capture and verification](../docs/design/README.md#capture-and-verification) lists the complete steps.

| Command          | Result                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------- |
| `pnpm capture`   | Takes every screenshot into `results/candidates/`                                       |
| `pnpm compare`   | Compares the captured images with the approved ones, without a browser                  |
| `pnpm check`     | Checks that the approved images are lossless WebP and that none is missing or left over |
| `pnpm verify`    | Takes the screenshots again and compares them in the browser                            |
| `pnpm reproduce` | Takes them again and compares them with `results/candidates/`                           |
| `pnpm colors`    | Checks the contrast of the appearance colors in three browsers                          |
| `pnpm test`      | Runs the tests of the tooling itself                                                    |
| `pnpm typecheck` | Generates the types of the API and checks the package                                   |

To capture one screen, pass its test title: `pnpm capture --grep "Ticket detail"`.
