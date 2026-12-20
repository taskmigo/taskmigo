import { createClient } from "@taskmigo/sdk";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { connectKernel } from "#/index.ts";

const cleanups: (() => void)[] = [];
beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

function open() {
  const kernel = connectKernel();
  const client = createClient(kernel.port);
  cleanups.push(client.close, kernel.close);

  return client.sdk;
}

const preference = {
  timeZone: "Asia/Ho_Chi_Minh",
  effectiveTimeZone: "Asia/Ho_Chi_Minh",
  unavailable: false,
  editable: true,
  tzdbVersion: "2026b",
  referenceInstant: "2026-12-20T00:00:00Z",
  offset: "+07:00",
  localTime: "2026-12-20T07:00:00",
};

test("timezone SDK uses authorized v1 routes, retains metadata and disables HTTP caching", async () => {
  const catalog = {
    tzdbVersion: "2026b",
    referenceInstant: preference.referenceInstant,
    timezones: [
      {
        id: preference.timeZone,
        offset: "+07:00",
        standardOffset: "+07:00",
        daylightSaving: false,
        fixedOffset: false,
      },
    ],
  };

  const occurrences = [
    { offset: "-04:00", instant: "2026-11-01T05:30:00Z" },
    { offset: "-05:00", instant: "2026-11-01T06:30:00Z" },
  ];

  const localTime = "2026-11-01T01:30:00";
  const conversion = { tzdbVersion: "2026b", instants: [], localTimes: [{ localTime, occurrences }], dates: [] };

  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(catalog))
    .mockResolvedValueOnce(Response.json(preference))
    .mockResolvedValueOnce(Response.json(preference))
    .mockResolvedValueOnce(Response.json(conversion));

  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(sdk.timeZones.catalog()).resolves.toEqual({ ok: true, value: catalog });
  await expect(sdk.timeZones.preference()).resolves.toEqual({ ok: true, value: preference });

  await expect(sdk.timeZones.setPreference({ timeZone: preference.timeZone })).resolves.toEqual({
    ok: true,
    value: preference,
  });

  await expect(sdk.timeZones.convert({ timeZone: "America/New_York", localTimes: [localTime] })).resolves.toEqual({
    ok: true,
    value: conversion,
  });

  const requests = fetcher.mock.calls.map(([request]) => {
    if (!(request instanceof Request)) {
      throw new TypeError("Expected a native Request");
    }

    return request;
  });

  expect(requests.map((request) => [request.method, new URL(request.url).pathname, request.cache])).toEqual([
    ["GET", "/api/bff/v1/timezones", "no-store"],
    ["GET", "/api/bff/v1/me/timezone", "no-store"],
    ["PUT", "/api/bff/v1/me/timezone", "no-store"],
    ["POST", "/api/bff/v1/timezones/convert", "no-store"],
  ]);
});

test("timezone SDK rejects oversized batches and propagates authentication failures", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status: 401 }));
  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(
    sdk.timeZones.convert({
      timeZone: "UTC",
      instants: Array.from({ length: 501 }, () => preference.referenceInstant),
    }),
  ).rejects.toMatchObject({ code: "INVALID_REQUEST" });

  expect(fetcher).not.toHaveBeenCalled();
  await expect(sdk.timeZones.preference()).resolves.toEqual({ ok: false, status: 401 });
});
