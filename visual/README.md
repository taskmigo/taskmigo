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
  await signIn(page, "/team/people/00000000-0000-4000-8000-000000000601");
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

| Route             | Records                                                      |
| ----------------- | ------------------------------------------------------------ |
| `/team/people/…`  | `601` Ada Lovelace (active), `604` Dennis Ritchie (retained) |
| `/team/groups/…`  | `401` onwards; `407` is the built-in Global Group            |
| `/access/roles/…` | `402` onwards; `408` is the built-in Basic User Role         |

The signed-in User (`001`) has no details page in the mock backend.
