import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchAccountSettings, saveAccountSettings } from "./account-settings.ts";

const fetchMock = vi.fn();

vi.stubGlobal("fetch", fetchMock);

afterEach(() => fetchMock.mockReset());

describe("account settings", () => {
  it(
    "reads every setting stored on the account",
    { meta: { requirement: ["GENERAL-AC-0003", "GENERAL-AC-0005"] } },
    async () => {
      fetchMock.mockResolvedValueOnce(Response.json({ success: true, data: { language: "ja", themeColor: "blue" } }));

      await expect(fetchAccountSettings(new AbortController().signal)).resolves.toEqual({
        language: "ja",
        themeColor: "blue",
      });

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/bff/v0/me/settings",
        expect.objectContaining({ signal: expect.anything() }),
      );
    },
  );

  it(
    "ignores failed answers and unsupported values",
    { meta: { requirement: ["GENERAL-FR-0002", "GENERAL-FR-0003"] } },
    async () => {
      fetchMock.mockResolvedValueOnce(new Response("{}", { status: 503 }));
      await expect(fetchAccountSettings()).resolves.toBeUndefined();

      fetchMock.mockResolvedValueOnce(Response.json({ data: { language: "fr", themeColor: "pink" } }));
      await expect(fetchAccountSettings()).resolves.toEqual({});
    },
  );

  it(
    "sends only the changed setting and reports whether it was saved",
    { meta: { requirement: ["GENERAL-AC-0003", "GENERAL-AC-0005"] } },
    async () => {
      fetchMock.mockResolvedValueOnce(Response.json({}));
      await expect(saveAccountSettings({ language: "vi" })).resolves.toBe(true);

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/bff/v0/me/settings",
        expect.objectContaining({ method: "PATCH", body: JSON.stringify({ language: "vi" }) }),
      );

      fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
      await expect(saveAccountSettings({ themeColor: "blue" })).resolves.toBe(false);
    },
  );
});
