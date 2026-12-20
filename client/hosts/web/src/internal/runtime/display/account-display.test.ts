import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchAccountDisplay, saveAccountDisplay } from "./account-display.ts";

const fetchMock = vi.fn();

vi.stubGlobal("fetch", fetchMock);

afterEach(() => fetchMock.mockReset());

describe("account display", () => {
  it("reads the settings stored on the account", { meta: { requirement: ["GENERAL-AC-0005"] } }, async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: { themeColor: "blue", pageWidth: "fluid" } }));

    await expect(fetchAccountDisplay(new AbortController().signal)).resolves.toEqual({
      themeColor: "blue",
      pageWidth: "fluid",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/bff/v0/me/display",
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it("ignores failed and unsupported answers", { meta: { requirement: ["GENERAL-FR-0003"] } }, async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 503 }));
    await expect(fetchAccountDisplay()).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce(Response.json({ data: { themeColor: "pink", pageWidth: "fluid" } }));
    await expect(fetchAccountDisplay()).resolves.toBeUndefined();
  });

  it(
    "stores the settings and reports whether they were saved",
    { meta: { requirement: ["GENERAL-AC-0005"] } },
    async () => {
      fetchMock.mockResolvedValueOnce(Response.json({}));
      await expect(saveAccountDisplay({ themeColor: "blue", pageWidth: "container" })).resolves.toBe(true);

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/bff/v0/me/display",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ themeColor: "blue", pageWidth: "container" }),
        }),
      );

      fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
      await expect(saveAccountDisplay({ themeColor: "indigo", pageWidth: "fluid" })).resolves.toBe(false);
    },
  );
});
