import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { CopyButton } from "./CopyButton";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it(
  "tells the user when it is copying, has copied and is ready again",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    const write = vi.spyOn(navigator.clipboard, "writeText").mockReturnValue(promise);
    render(<CopyButton text="a" label="Copy" />);
    const button = page.getByRole("button", { name: "Copy" });
    const status = page.getByRole("status");
    await expect.element(status).toHaveTextContent("");
    await button.click();
    await expect.element(status).toHaveTextContent("Copying…");
    await button.click();
    expect(write).toHaveBeenCalledOnce();
    resolve();
    await expect.element(status).toHaveTextContent("Copied");
    await expect.element(status, { timeout: 5000 }).toHaveTextContent("");
  },
);

it("keeps a failure visible until the next attempt", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  const write = vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new DOMException("Not focused"));
  render(<CopyButton text="a" label="Copy" />);
  const button = page.getByRole("button", { name: "Copy" });
  const status = page.getByRole("status");
  await button.click();
  await expect.element(status).toHaveTextContent("Copy failed");
  write.mockResolvedValueOnce();
  await button.click();
  await expect.element(status).toHaveTextContent("Copied");
});
