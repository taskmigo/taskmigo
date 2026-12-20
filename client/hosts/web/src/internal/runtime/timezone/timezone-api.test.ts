import { afterEach, describe, expect, it, vi } from "vitest";
import { convertTimeZone, fetchTimeZoneCatalog, wallTimeDate } from "./timezone-api";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => fetchMock.mockReset());

describe("authoritative timezone API", () => {
  it("loads the uncached server catalog", { meta: { requirement: ["GENERAL-AC-0005"] } }, async () => {
    const catalog = {
      tzdbVersion: "2026b",
      referenceInstant: "2026-12-20T00:00:00Z",
      timezones: [{ id: "Asia/Ho_Chi_Minh", offset: "+07:00" }],
    };

    fetchMock.mockResolvedValueOnce(Response.json(catalog));

    await expect(fetchTimeZoneCatalog(new AbortController().signal)).resolves.toEqual(catalog);

    expect(fetchMock).toHaveBeenCalledWith("/api/bff/v1/timezones", expect.objectContaining({ cache: "no-store" }));
  });

  it(
    "preserves server-resolved overlap occurrences and wall times",
    { meta: { requirement: ["GENERAL-AC-0006"] } },
    async () => {
      const localTime = "2026-11-01T01:30:00";

      const occurrences = [
        { offset: "-04:00", instant: "2026-11-01T05:30:00Z" },
        { offset: "-05:00", instant: "2026-11-01T06:30:00Z" },
      ];

      fetchMock.mockResolvedValueOnce(
        Response.json({ tzdbVersion: "2026b", instants: [], localTimes: [{ localTime, occurrences }], dates: [] }),
      );

      const result = await convertTimeZone("America/New_York", { localTimes: [localTime] });

      expect(result.localTimes[0]?.occurrences).toEqual(occurrences);
      expect(wallTimeDate(localTime).toISOString()).toBe("2026-11-01T01:30:00.000Z");
    },
  );
});
