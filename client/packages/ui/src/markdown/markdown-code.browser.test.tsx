import { cleanup, render } from "@testing-library/react";
import { bundledThemesInfo } from "shiki/themes";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { MarkdownContent } from "./MarkdownContent";
import { Browsers, Features } from "../../../../test/tags";

afterEach(cleanup);

// Themes stay loaded for the whole file, so this test needs a file of its own. Vitest also fails it
// when the failed request is left unhandled.
it(
  "keeps code readable when its colors fail to load, and tries again on the next change",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const theme = bundledThemesInfo.find(({ id }) => id === "github-light")!;
    const load = vi.spyOn(theme, "import").mockRejectedValueOnce(new Error("offline"));
    const { rerender } = render(<MarkdownContent value={"```ts\nconst first = 1;\n```"} />);
    await expect.poll(() => load.mock.settledResults[0]?.type).toBe("rejected");
    await expect.element(page.getByText("const first = 1;")).toBeVisible();

    rerender(<MarkdownContent value={"```ts\nconst second = 2;\n```"} />);

    await expect.poll(() => page.getByText("const").element().getAttribute("style")).toContain("--x-syntax");

    expect(load).toHaveBeenCalledTimes(2);
  },
);
