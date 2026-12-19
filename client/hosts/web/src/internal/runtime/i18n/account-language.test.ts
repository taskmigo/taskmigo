import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchAccountLanguage, saveAccountLanguage } from "./account-language.ts";

const fetchMock = vi.fn();

vi.stubGlobal("fetch", fetchMock);

afterEach(() => fetchMock.mockReset());

describe("account language", () => {
  it("reads the setting stored on the account", { meta: { requirement: ["GENERAL-AC-0003"] } }, async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ success: true, data: { language: "ja" } }));

    await expect(fetchAccountLanguage(new AbortController().signal)).resolves.toBe("ja");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/bff/v0/me/language",
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it("ignores failed and unsupported answers", { meta: { requirement: ["GENERAL-FR-0002"] } }, async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 503 }));
    await expect(fetchAccountLanguage()).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce(Response.json({ data: { language: "fr" } }));
    await expect(fetchAccountLanguage()).resolves.toBeUndefined();
  });

  it(
    "stores the setting and reports whether it was saved",
    { meta: { requirement: ["GENERAL-AC-0003"] } },
    async () => {
      fetchMock.mockResolvedValueOnce(Response.json({}));
      await expect(saveAccountLanguage("vi")).resolves.toBe(true);

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/bff/v0/me/language",
        expect.objectContaining({ method: "PUT", body: JSON.stringify({ language: "vi" }) }),
      );

      fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
      await expect(saveAccountLanguage("provider")).resolves.toBe(false);
    },
  );
});
