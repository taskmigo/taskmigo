# Visual tests

This package takes the screenshots of the Web application and compares them with the approved images in `docs/design/`. It runs the production build against a mock backend, so it needs no server and no Kubernetes. [Visual baseline approval](../docs/design/README.md) owns the rules for baselines, review and approval.

| Folder     | Content                                                                           |
| ---------- | --------------------------------------------------------------------------------- |
| `screens/` | The specs that open the screens and take the screenshots                          |
| `capture/` | What the specs share, and the run of a capture in CI: build, shards, resource use |
| `backend/` | The mock API and the sign-in provider. See the [backend guide](backend/README.md) |
| `review/`  | Comparison with the approved images, the review report and its publication        |
| `colors/`  | A check of the contrast of every appearance color in Chromium, Firefox and WebKit |
| `inspect/` | Helpers to try out a change by hand-written scenarios, without baselines          |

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

## Inspecting a change

`pnpm --dir visual run inspect` runs scenarios against the same application and mock backend, on a desktop and a mobile viewport. It builds the client, starts Redis when none listens on port 6379, and compares and writes no baseline. Write the scenarios to `results/inspect/<name>.inspect.ts`:

```ts
import { answer, look, signIn, test } from "#/inspect/page.ts";

test("a refused deletion stays on the page", async ({ page }) => {
  await signIn(page, "/instance/users/00000000-0000-4000-8000-000000000601");
  await answer(page, "DELETE", /\/api\/bff\//, 403);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await look(page, "refused");
});
```

| Helper                               | Result                                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `signIn(page, path)`                 | Signs in and opens the path                                                                   |
| `look(page, label)`                  | Prints the URL, focus, horizontal overflow and accessibility tree, and saves a picture        |
| `answer(page, method, path, status)` | Decides the result of a request. Use it for every write that the mock backend has no data for |
| `selectScenario(page, name)`         | Chooses other data of the mock backend                                                        |

`--no-build` reuses the last build. Other arguments go to Playwright: name your scenario file, so that a file left by an earlier review does not run. The projects are desktop and mobile in the light theme; in a scenario, `page.emulateMedia` gives the dark theme and `page.setViewportSize` another size.

The mock backend has these records, with IDs that end in the number shown after `00000000-0000-4000-8000-000000000`:

| Route                | Records                                                      |
| -------------------- | ------------------------------------------------------------ |
| `/instance/users/…`  | `601` Ada Lovelace (active), `604` Dennis Ritchie (retained) |
| `/instance/groups/…` | `401` onwards; `407` is the built-in Global Group            |
| `/instance/roles/…`  | `402` onwards; `408` is the built-in Basic User Role         |

The signed-in User (`001`) has no details page in the mock backend.

## Browsing the application

`pnpm --dir visual run inspect --serve` builds the client and keeps the same application and mock backend running on `http://127.0.0.1:4173`, for Playwright MCP or any local browser. It prints `Ready at …` when all servers answer, and the command that stops it. Sign in as `preview` with the password `preview`. `--no-build` reuses the last build.

- Run it in the background, and stop it before a scenario run: both use the same ports.
- One review at a time can use it, as the ports and the MCP browser are shared.
- The browser gets the default data. Organization screens, changes to Tickets, Types and Fields, and other data sets need a scenario: add a route for `**/*` with only the header `x-taskmigo-visual-scenario: <name>:mcp`, and no status or body. The names are the ones that `selectScenario` takes in [the screen specs](screens/), such as `organizations`.
- The mock backend makes up an answer for a write that it has no scenario for. Judge the feedback of a write in a scenario file with `answer`: a route in the browser cannot select a method, so it also replaces the reads of that URL.
- Save pictures under `visual/results/`, which Git ignores.
